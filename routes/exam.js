const express = require('express');
const router = express.Router();
const { body, param, query } = require('express-validator');
const { validateRequest } = require('../middleware/validation');
const { authenticate, authorize } = require('../utils/auth');
const { Exam, ExamResult, ReportCard } = require('../models/Exam');
const Class = require('../models/Class');
const User = require('../models/User');

// ==================== EXAM ROUTES ====================

// Get all exams for a school
router.get('/',
  authenticate,
  authorize(['admin', 'staff', 'student', 'parent']),
  [
    query('classId').optional().isMongoId().withMessage('Invalid class ID'),
    query('academicYear').optional().isString().trim(),
    query('examType').optional().isIn(['unit_test', 'mid_term', 'final', 'project', 'assignment', 'quiz']),
    query('isActive').optional().isBoolean(),
    validateRequest
  ],
  async (req, res) => {
    try {
      const { classId, academicYear, examType, isActive } = req.query;
      const schoolId = req.user.school;

      let query = { school: schoolId };
      
      if (classId) query.class = classId;
      if (academicYear) query.academicYear = academicYear;
      if (examType) query.examType = examType;
      if (isActive !== undefined) query.isActive = isActive;

      const exams = await Exam.find(query)
        .populate('class', 'name section')
        .populate('createdBy', 'name email')
        .sort({ examDate: -1 });

      res.json({
        success: true,
        data: exams,
        count: exams.length
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching exams',
        error: error.message
      });
    }
  }
);

// Get a specific exam
router.get('/:id',
  authenticate,
  authorize(['admin', 'staff', 'student', 'parent']),
  [
    param('id').isMongoId().withMessage('Invalid exam ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const examId = req.params.id;
      const schoolId = req.user.school;

      const exam = await Exam.findOne({ _id: examId, school: schoolId })
        .populate('class', 'name section')
        .populate('createdBy', 'name email');

      if (!exam) {
        return res.status(404).json({
          success: false,
          message: 'Exam not found'
        });
      }

      res.json({
        success: true,
        data: exam
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching exam',
        error: error.message
      });
    }
  }
);

// Create a new exam
router.post('/',
  authenticate,
  authorize(['admin', 'staff']),
  [
    body('name').isString().trim().isLength({ min: 1, max: 100 }).withMessage('Exam name is required and must be 1-100 characters'),
    body('class').isMongoId().withMessage('Valid class ID is required'),
    body('academicYear').isString().trim().notEmpty().withMessage('Academic year is required'),
    body('examType').isIn(['unit_test', 'mid_term', 'final', 'project', 'assignment', 'quiz']).withMessage('Invalid exam type'),
    body('subjects').isArray({ min: 1 }).withMessage('At least one subject is required'),
    body('subjects.*.subject').isString().trim().notEmpty().withMessage('Subject name is required'),
    body('subjects.*.maxMarks').isInt({ min: 1 }).withMessage('Maximum marks must be a positive integer'),
    body('subjects.*.passMarks').isInt({ min: 0 }).withMessage('Pass marks must be a non-negative integer'),
    body('examDate').isISO8601().withMessage('Valid exam date is required'),
    body('startTime').matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Start time must be in HH:MM format'),
    body('endTime').matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('End time must be in HH:MM format'),
    body('duration').isInt({ min: 1 }).withMessage('Duration must be a positive integer'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const schoolId = req.user.school;
      const {
        name,
        class: classId,
        academicYear,
        examType,
        subjects,
        examDate,
        startTime,
        endTime,
        duration
      } = req.body;

      // Verify class exists
      const classData = await Class.findOne({ _id: classId, school: schoolId });
      if (!classData) {
        return res.status(404).json({
          success: false,
          message: 'Class not found'
        });
      }

      const newExam = new Exam({
        school: schoolId,
        name,
        class: classId,
        academicYear,
        examType,
        subjects,
        examDate: new Date(examDate),
        startTime,
        endTime,
        duration,
        createdBy: req.user.id
      });

      await newExam.save();

      const populatedExam = await Exam.findById(newExam._id)
        .populate('class', 'name section')
        .populate('createdBy', 'name email');

      res.status(201).json({
        success: true,
        message: 'Exam created successfully',
        data: populatedExam
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error creating exam',
        error: error.message
      });
    }
  }
);

// Update exam
router.put('/:id',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('id').isMongoId().withMessage('Invalid exam ID'),
    body('name').optional().isString().trim().isLength({ min: 1, max: 100 }).withMessage('Exam name must be 1-100 characters'),
    body('subjects').optional().isArray({ min: 1 }).withMessage('At least one subject is required'),
    body('examDate').optional().isISO8601().withMessage('Valid exam date is required'),
    body('startTime').optional().matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Start time must be in HH:MM format'),
    body('endTime').optional().matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('End time must be in HH:MM format'),
    body('duration').optional().isInt({ min: 1 }).withMessage('Duration must be a positive integer'),
    body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const examId = req.params.id;
      const schoolId = req.user.school;
      const updateData = req.body;

      const exam = await Exam.findOne({ _id: examId, school: schoolId });

      if (!exam) {
        return res.status(404).json({
          success: false,
          message: 'Exam not found'
        });
      }

      const updatedExam = await Exam.findByIdAndUpdate(
        examId,
        updateData,
        { new: true, runValidators: true }
      ).populate('class', 'name section')
       .populate('createdBy', 'name email');

      res.json({
        success: true,
        message: 'Exam updated successfully',
        data: updatedExam
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error updating exam',
        error: error.message
      });
    }
  }
);

// Publish exam
router.patch('/:id/publish',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('id').isMongoId().withMessage('Invalid exam ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const examId = req.params.id;
      const schoolId = req.user.school;

      const exam = await Exam.findOne({ _id: examId, school: schoolId });

      if (!exam) {
        return res.status(404).json({
          success: false,
          message: 'Exam not found'
        });
      }

      exam.isPublished = true;
      exam.publishedAt = new Date();
      exam.publishedBy = req.user.id;
      await exam.save();

      res.json({
        success: true,
        message: 'Exam published successfully',
        data: exam
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error publishing exam',
        error: error.message
      });
    }
  }
);

// ==================== EXAM RESULT ROUTES ====================

// Get exam results
router.get('/:examId/results',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('examId').isMongoId().withMessage('Invalid exam ID'),
    query('classId').optional().isMongoId().withMessage('Invalid class ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const examId = req.params.examId;
      const { classId } = req.query;
      const schoolId = req.user.school;

      let query = { school: schoolId, exam: examId };
      if (classId) query.class = classId;

      const results = await ExamResult.find(query)
        .populate('student', 'name email phone')
        .populate('class', 'name section')
        .populate('enteredBy', 'name email')
        .sort({ percentage: -1 });

      res.json({
        success: true,
        data: results,
        count: results.length
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching exam results',
        error: error.message
      });
    }
  }
);

// Get student exam result
router.get('/:examId/results/student/:studentId',
  authenticate,
  authorize(['admin', 'staff', 'student', 'parent']),
  [
    param('examId').isMongoId().withMessage('Invalid exam ID'),
    param('studentId').isMongoId().withMessage('Invalid student ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const examId = req.params.examId;
      const studentId = req.params.studentId;
      const schoolId = req.user.school;

      // Check access permissions
      if (req.user.role === 'student' && req.user.id !== studentId) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      if (req.user.role === 'parent') {
        const student = await User.findOne({
          _id: studentId,
          school: schoolId,
          role: 'student',
          parents: req.user.id
        });

        if (!student) {
          return res.status(403).json({
            success: false,
            message: 'Access denied'
          });
        }
      }

      const result = await ExamResult.findOne({
        school: schoolId,
        exam: examId,
        student: studentId
      }).populate('student', 'name email phone')
        .populate('class', 'name section')
        .populate('enteredBy', 'name email');

      if (!result) {
        return res.status(404).json({
          success: false,
          message: 'Exam result not found'
        });
      }

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching exam result',
        error: error.message
      });
    }
  }
);

// Add/Update exam result
router.post('/:examId/results',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('examId').isMongoId().withMessage('Invalid exam ID'),
    body('studentId').isMongoId().withMessage('Valid student ID is required'),
    body('subjectMarks').isArray({ min: 1 }).withMessage('At least one subject mark is required'),
    body('subjectMarks.*.subject').isString().trim().notEmpty().withMessage('Subject name is required'),
    body('subjectMarks.*.marksObtained').isFloat({ min: 0 }).withMessage('Marks obtained must be a non-negative number'),
    body('subjectMarks.*.maxMarks').isFloat({ min: 1 }).withMessage('Maximum marks must be a positive number'),
    body('remarks').optional().isString().trim().isLength({ max: 500 }).withMessage('Remarks must be 500 characters or less'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const examId = req.params.examId;
      const { studentId, subjectMarks, remarks } = req.body;
      const schoolId = req.user.school;

      // Verify exam exists
      const exam = await Exam.findOne({ _id: examId, school: schoolId });
      if (!exam) {
        return res.status(404).json({
          success: false,
          message: 'Exam not found'
        });
      }

      // Verify student exists and belongs to the exam class
      const student = await User.findOne({
        _id: studentId,
        school: schoolId,
        role: 'student',
        isActive: true
      });

      if (!student) {
        return res.status(404).json({
          success: false,
          message: 'Student not found'
        });
      }

      const classData = await Class.findOne({
        _id: exam.class,
        students: studentId
      });

      if (!classData) {
        return res.status(400).json({
          success: false,
          message: 'Student is not enrolled in this class'
        });
      }

      // Calculate subject-wise grades and percentages
      const processedSubjectMarks = subjectMarks.map(subject => {
        const percentage = subject.maxMarks > 0 ? Math.round((subject.marksObtained / subject.maxMarks) * 100) : 0;
        let grade;
        
        if (percentage >= 90) grade = 'A+';
        else if (percentage >= 80) grade = 'A';
        else if (percentage >= 70) grade = 'B+';
        else if (percentage >= 60) grade = 'B';
        else if (percentage >= 50) grade = 'C+';
        else if (percentage >= 40) grade = 'C';
        else if (percentage >= 33) grade = 'D';
        else grade = 'F';
        
        return {
          ...subject,
          percentage,
          grade
        };
      });

      // Check if result already exists
      let examResult = await ExamResult.findOne({
        school: schoolId,
        exam: examId,
        student: studentId
      });

      if (examResult) {
        // Update existing result
        examResult.subjectMarks = processedSubjectMarks;
        examResult.remarks = remarks;
        examResult.enteredBy = req.user.id;
        examResult.enteredAt = new Date();
      } else {
        // Create new result
        examResult = new ExamResult({
          school: schoolId,
          exam: examId,
          student: studentId,
          class: exam.class,
          academicYear: exam.academicYear,
          subjectMarks: processedSubjectMarks,
          remarks,
          enteredBy: req.user.id
        });
      }

      await examResult.save();

      const populatedResult = await ExamResult.findById(examResult._id)
        .populate('student', 'name email phone')
        .populate('class', 'name section')
        .populate('enteredBy', 'name email');

      res.json({
        success: true,
        message: 'Exam result saved successfully',
        data: populatedResult
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error saving exam result',
        error: error.message
      });
    }
  }
);

// Publish exam results
router.patch('/:examId/results/publish',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('examId').isMongoId().withMessage('Invalid exam ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const examId = req.params.examId;
      const schoolId = req.user.school;

      const results = await ExamResult.find({
        school: schoolId,
        exam: examId
      });

      if (results.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'No results found for this exam'
        });
      }

      // Publish all results
      for (const result of results) {
        result.publishResult();
        await result.save();
      }

      res.json({
        success: true,
        message: 'Exam results published successfully',
        count: results.length
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error publishing exam results',
        error: error.message
      });
    }
  }
);

// Get class performance summary
router.get('/:examId/performance',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('examId').isMongoId().withMessage('Invalid exam ID'),
    query('classId').optional().isMongoId().withMessage('Invalid class ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const examId = req.params.examId;
      const { classId } = req.query;
      const schoolId = req.user.school;

      const performance = await ExamResult.getClassPerformance(schoolId, examId, classId);

      res.json({
        success: true,
        data: performance[0] || {
          totalStudents: 0,
          averagePercentage: 0,
          highestPercentage: 0,
          lowestPercentage: 0,
          passedStudents: 0,
          failedStudents: 0
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching performance summary',
        error: error.message
      });
    }
  }
);

// ==================== REPORT CARD ROUTES ====================

// Get report cards
router.get('/report-cards',
  authenticate,
  authorize(['admin', 'staff', 'student', 'parent']),
  [
    query('studentId').optional().isMongoId().withMessage('Invalid student ID'),
    query('classId').optional().isMongoId().withMessage('Invalid class ID'),
    query('academicYear').optional().isString().trim(),
    query('term').optional().isIn(['first_term', 'second_term', 'final']),
    validateRequest
  ],
  async (req, res) => {
    try {
      const { studentId, classId, academicYear, term } = req.query;
      const schoolId = req.user.school;

      let query = { school: schoolId };
      
      if (studentId) query.student = studentId;
      if (classId) query.class = classId;
      if (academicYear) query.academicYear = academicYear;
      if (term) query.term = term;

      // Check access permissions for students and parents
      if (req.user.role === 'student') {
        query.student = req.user.id;
      }

      if (req.user.role === 'parent') {
        const student = await User.findOne({
          school: schoolId,
          role: 'student',
          parents: req.user.id
        });

        if (student) {
          query.student = student._id;
        } else {
          return res.status(403).json({
            success: false,
            message: 'Access denied'
          });
        }
      }

      const reportCards = await ReportCard.find(query)
        .populate('student', 'name email phone')
        .populate('class', 'name section')
        .populate('generatedBy', 'name email')
        .sort({ createdAt: -1 });

      res.json({
        success: true,
        data: reportCards,
        count: reportCards.length
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching report cards',
        error: error.message
      });
    }
  }
);

// Generate report card
router.post('/report-cards/generate',
  authenticate,
  authorize(['admin', 'staff']),
  [
    body('studentId').isMongoId().withMessage('Valid student ID is required'),
    body('academicYear').isString().trim().notEmpty().withMessage('Academic year is required'),
    body('term').isIn(['first_term', 'second_term', 'final']).withMessage('Invalid term'),
    body('examResults').isArray().withMessage('Exam results must be an array'),
    body('subjectWisePerformance').isArray().withMessage('Subject-wise performance must be an array'),
    body('overallPerformance').isObject().withMessage('Overall performance is required'),
    body('attendance').isObject().withMessage('Attendance data is required'),
    body('remarks.classTeacher').optional().isString().trim().isLength({ max: 300 }),
    body('remarks.principal').optional().isString().trim().isLength({ max: 300 }),
    validateRequest
  ],
  async (req, res) => {
    try {
      const {
        studentId,
        academicYear,
        term,
        examResults,
        subjectWisePerformance,
        overallPerformance,
        attendance,
        remarks
      } = req.body;
      const schoolId = req.user.school;

      // Verify student exists
      const student = await User.findOne({
        _id: studentId,
        school: schoolId,
        role: 'student',
        isActive: true
      });

      if (!student) {
        return res.status(404).json({
          success: false,
          message: 'Student not found'
        });
      }

      // Get student's class
      const classData = await Class.findOne({
        school: schoolId,
        students: studentId,
        academicYear
      });

      if (!classData) {
        return res.status(400).json({
          success: false,
          message: 'Student is not enrolled in any class for this academic year'
        });
      }

      // Check if report card already exists
      const existingReportCard = await ReportCard.findOne({
        school: schoolId,
        student: studentId,
        academicYear,
        term
      });

      if (existingReportCard) {
        return res.status(400).json({
          success: false,
          message: 'Report card already exists for this student, academic year, and term'
        });
      }

      const newReportCard = new ReportCard({
        school: schoolId,
        student: studentId,
        class: classData._id,
        academicYear,
        term,
        examResults,
        subjectWisePerformance,
        overallPerformance,
        attendance,
        remarks,
        generatedBy: req.user.id
      });

      await newReportCard.save();

      const populatedReportCard = await ReportCard.findById(newReportCard._id)
        .populate('student', 'name email phone')
        .populate('class', 'name section')
        .populate('generatedBy', 'name email');

      res.status(201).json({
        success: true,
        message: 'Report card generated successfully',
        data: populatedReportCard
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error generating report card',
        error: error.message
      });
    }
  }
);

// Publish report card
router.patch('/report-cards/:id/publish',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('id').isMongoId().withMessage('Invalid report card ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const reportCardId = req.params.id;
      const schoolId = req.user.school;

      const reportCard = await ReportCard.findOne({ _id: reportCardId, school: schoolId });

      if (!reportCard) {
        return res.status(404).json({
          success: false,
          message: 'Report card not found'
        });
      }

      reportCard.isPublished = true;
      reportCard.publishedAt = new Date();
      reportCard.publishedBy = req.user.id;
      await reportCard.save();

      res.json({
        success: true,
        message: 'Report card published successfully',
        data: reportCard
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error publishing report card',
        error: error.message
      });
    }
  }
);

module.exports = router; 