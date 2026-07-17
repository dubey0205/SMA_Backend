const express = require('express');
const router = express.Router();
const { body, param, query } = require('express-validator');
const { validateRequest } = require('../middleware/validation');
const { authenticate, authorize } = require('../utils/auth');
const Class = require('../models/Class');
const User = require('../models/User');

// Get all classes for a school
router.get('/', 
  authenticate,
  authorize(['admin', 'staff']),
  [
    query('academicYear').optional().isString().trim(),
    query('isActive').optional().isBoolean(),
    validateRequest
  ],
  async (req, res) => {
    try {
      const { academicYear, isActive } = req.query;
      const schoolId = req.user.school;

      let query = { school: schoolId };
      
      if (academicYear) {
        query.academicYear = academicYear;
      }
      
      if (isActive !== undefined) {
        query.isActive = isActive;
      }

      const classes = await Class.find(query)
        .populate('classTeacher', 'name email phone')
        .populate('subjects.teacher', 'name email phone')
        .populate('students', 'name email phone')
        .sort({ name: 1, section: 1 });

      res.json({
        success: true,
        data: classes,
        count: classes.length
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching classes',
        error: error.message
      });
    }
  }
);

// Get a specific class
router.get('/:id',
  authenticate,
  authorize(['admin', 'staff', 'student', 'parent']),
  [
    param('id').isMongoId().withMessage('Invalid class ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const classId = req.params.id;
      const schoolId = req.user.school;

      const classData = await Class.findOne({ _id: classId, school: schoolId })
        .populate('classTeacher', 'name email phone')
        .populate('subjects.teacher', 'name email phone')
        .populate('students', 'name email phone');

      if (!classData) {
        return res.status(404).json({
          success: false,
          message: 'Class not found'
        });
      }

      res.json({
        success: true,
        data: classData
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching class',
        error: error.message
      });
    }
  }
);

// Create a new class
router.post('/',
  authenticate,
  authorize(['admin']),
  [
    body('name').isString().trim().isLength({ min: 1, max: 20 }).withMessage('Class name is required and must be 1-20 characters'),
    body('section').isString().trim().isLength({ min: 1, max: 5 }).withMessage('Section is required and must be 1-5 characters'),
    body('academicYear').isString().trim().notEmpty().withMessage('Academic year is required'),
    body('classTeacher').isMongoId().withMessage('Valid class teacher ID is required'),
    body('subjects').isArray().withMessage('Subjects must be an array'),
    body('subjects.*.name').isString().trim().notEmpty().withMessage('Subject name is required'),
    body('subjects.*.code').isString().trim().notEmpty().withMessage('Subject code is required'),
    body('subjects.*.teacher').isMongoId().withMessage('Valid subject teacher ID is required'),
    body('maxStudents').optional().isInt({ min: 1 }).withMessage('Max students must be a positive integer'),
    body('schedule.startTime').matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Start time must be in HH:MM format'),
    body('schedule.endTime').matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('End time must be in HH:MM format'),
    body('schedule.days').isArray({ min: 1 }).withMessage('At least one day is required'),
    body('schedule.days.*').isIn(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']).withMessage('Invalid day'),
    body('roomNumber').optional().isString().trim().isLength({ max: 10 }).withMessage('Room number must be 10 characters or less'),
    body('capacity').optional().isInt({ min: 1 }).withMessage('Capacity must be a positive integer'),
    body('description').optional().isString().trim().isLength({ max: 500 }).withMessage('Description must be 500 characters or less'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const schoolId = req.user.school;
      const {
        name,
        section,
        academicYear,
        classTeacher,
        subjects,
        maxStudents,
        schedule,
        roomNumber,
        capacity,
        description
      } = req.body;

      // Check if class already exists
      const existingClass = await Class.findOne({
        school: schoolId,
        name,
        section,
        academicYear
      });

      if (existingClass) {
        return res.status(400).json({
          success: false,
          message: 'Class with this name and section already exists for this academic year'
        });
      }

      // Verify class teacher exists and is staff
      const teacher = await User.findOne({
        _id: classTeacher,
        school: schoolId,
        role: 'staff',
        isActive: true
      });

      if (!teacher) {
        return res.status(400).json({
          success: false,
          message: 'Invalid class teacher'
        });
      }

      // Verify subject teachers exist and are staff
      for (const subject of subjects) {
        const subjectTeacher = await User.findOne({
          _id: subject.teacher,
          school: schoolId,
          role: 'staff',
          isActive: true
        });

        if (!subjectTeacher) {
          return res.status(400).json({
            success: false,
            message: `Invalid teacher for subject: ${subject.name}`
          });
        }
      }

      const newClass = new Class({
        school: schoolId,
        name,
        section,
        academicYear,
        classTeacher,
        subjects,
        maxStudents: maxStudents || 40,
        schedule,
        roomNumber,
        capacity: capacity || 40,
        description
      });

      await newClass.save();

      const populatedClass = await Class.findById(newClass._id)
        .populate('classTeacher', 'name email phone')
        .populate('subjects.teacher', 'name email phone');

      res.status(201).json({
        success: true,
        message: 'Class created successfully',
        data: populatedClass
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error creating class',
        error: error.message
      });
    }
  }
);

// Update a class
router.put('/:id',
  authenticate,
  authorize(['admin']),
  [
    param('id').isMongoId().withMessage('Invalid class ID'),
    body('name').optional().isString().trim().isLength({ min: 1, max: 20 }).withMessage('Class name must be 1-20 characters'),
    body('section').optional().isString().trim().isLength({ min: 1, max: 5 }).withMessage('Section must be 1-5 characters'),
    body('classTeacher').optional().isMongoId().withMessage('Valid class teacher ID is required'),
    body('subjects').optional().isArray().withMessage('Subjects must be an array'),
    body('maxStudents').optional().isInt({ min: 1 }).withMessage('Max students must be a positive integer'),
    body('schedule.startTime').optional().matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Start time must be in HH:MM format'),
    body('schedule.endTime').optional().matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('End time must be in HH:MM format'),
    body('schedule.days').optional().isArray({ min: 1 }).withMessage('At least one day is required'),
    body('roomNumber').optional().isString().trim().isLength({ max: 10 }).withMessage('Room number must be 10 characters or less'),
    body('capacity').optional().isInt({ min: 1 }).withMessage('Capacity must be a positive integer'),
    body('description').optional().isString().trim().isLength({ max: 500 }).withMessage('Description must be 500 characters or less'),
    body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const classId = req.params.id;
      const schoolId = req.user.school;
      const updateData = req.body;

      const classData = await Class.findOne({ _id: classId, school: schoolId });

      if (!classData) {
        return res.status(404).json({
          success: false,
          message: 'Class not found'
        });
      }

      // Check if updating name/section would create a duplicate
      if ((updateData.name || updateData.section) && updateData.academicYear) {
        const existingClass = await Class.findOne({
          _id: { $ne: classId },
          school: schoolId,
          name: updateData.name || classData.name,
          section: updateData.section || classData.section,
          academicYear: updateData.academicYear || classData.academicYear
        });

        if (existingClass) {
          return res.status(400).json({
            success: false,
            message: 'Class with this name and section already exists for this academic year'
          });
        }
      }

      // Verify class teacher if being updated
      if (updateData.classTeacher) {
        const teacher = await User.findOne({
          _id: updateData.classTeacher,
          school: schoolId,
          role: 'staff',
          isActive: true
        });

        if (!teacher) {
          return res.status(400).json({
            success: false,
            message: 'Invalid class teacher'
          });
        }
      }

      // Verify subject teachers if being updated
      if (updateData.subjects) {
        for (const subject of updateData.subjects) {
          if (subject.teacher) {
            const subjectTeacher = await User.findOne({
              _id: subject.teacher,
              school: schoolId,
              role: 'staff',
              isActive: true
            });

            if (!subjectTeacher) {
              return res.status(400).json({
                success: false,
                message: `Invalid teacher for subject: ${subject.name}`
              });
            }
          }
        }
      }

      const updatedClass = await Class.findByIdAndUpdate(
        classId,
        updateData,
        { new: true, runValidators: true }
      ).populate('classTeacher', 'name email phone')
       .populate('subjects.teacher', 'name email phone')
       .populate('students', 'name email phone');

      res.json({
        success: true,
        message: 'Class updated successfully',
        data: updatedClass
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error updating class',
        error: error.message
      });
    }
  }
);

// Delete a class
router.delete('/:id',
  authenticate,
  authorize(['admin']),
  [
    param('id').isMongoId().withMessage('Invalid class ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const classId = req.params.id;
      const schoolId = req.user.school;

      const classData = await Class.findOne({ _id: classId, school: schoolId });

      if (!classData) {
        return res.status(404).json({
          success: false,
          message: 'Class not found'
        });
      }

      // Check if class has students
      if (classData.students.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete class with enrolled students. Please transfer students first.'
        });
      }

      await Class.findByIdAndDelete(classId);

      res.json({
        success: true,
        message: 'Class deleted successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error deleting class',
        error: error.message
      });
    }
  }
);

// Add student to class
router.post('/:id/students',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('id').isMongoId().withMessage('Invalid class ID'),
    body('studentId').isMongoId().withMessage('Valid student ID is required'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const classId = req.params.id;
      const { studentId } = req.body;
      const schoolId = req.user.school;

      const classData = await Class.findOne({ _id: classId, school: schoolId });

      if (!classData) {
        return res.status(404).json({
          success: false,
          message: 'Class not found'
        });
      }

      // Check if class is full
      if (classData.isFull()) {
        return res.status(400).json({
          success: false,
          message: 'Class is full'
        });
      }

      // Verify student exists and is active
      const student = await User.findOne({
        _id: studentId,
        school: schoolId,
        role: 'student',
        isActive: true
      });

      if (!student) {
        return res.status(400).json({
          success: false,
          message: 'Invalid student'
        });
      }

      // Check if student is already in this class
      if (classData.students.includes(studentId)) {
        return res.status(400).json({
          success: false,
          message: 'Student is already enrolled in this class'
        });
      }

      // Remove student from other classes in the same academic year
      await Class.updateMany(
        { 
          school: schoolId, 
          academicYear: classData.academicYear,
          students: studentId 
        },
        { $pull: { students: studentId } }
      );

      // Add student to this class
      classData.addStudent(studentId);
      await classData.save();

      const updatedClass = await Class.findById(classId)
        .populate('classTeacher', 'name email phone')
        .populate('subjects.teacher', 'name email phone')
        .populate('students', 'name email phone');

      res.json({
        success: true,
        message: 'Student added to class successfully',
        data: updatedClass
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error adding student to class',
        error: error.message
      });
    }
  }
);

// Remove student from class
router.delete('/:id/students/:studentId',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('id').isMongoId().withMessage('Invalid class ID'),
    param('studentId').isMongoId().withMessage('Invalid student ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const classId = req.params.id;
      const studentId = req.params.studentId;
      const schoolId = req.user.school;

      const classData = await Class.findOne({ _id: classId, school: schoolId });

      if (!classData) {
        return res.status(404).json({
          success: false,
          message: 'Class not found'
        });
      }

      // Check if student is in this class
      if (!classData.students.includes(studentId)) {
        return res.status(400).json({
          success: false,
          message: 'Student is not enrolled in this class'
        });
      }

      classData.removeStudent(studentId);
      await classData.save();

      const updatedClass = await Class.findById(classId)
        .populate('classTeacher', 'name email phone')
        .populate('subjects.teacher', 'name email phone')
        .populate('students', 'name email phone');

      res.json({
        success: true,
        message: 'Student removed from class successfully',
        data: updatedClass
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error removing student from class',
        error: error.message
      });
    }
  }
);

// Add subject to class
router.post('/:id/subjects',
  authenticate,
  authorize(['admin']),
  [
    param('id').isMongoId().withMessage('Invalid class ID'),
    body('name').isString().trim().notEmpty().withMessage('Subject name is required'),
    body('code').isString().trim().notEmpty().withMessage('Subject code is required'),
    body('teacher').isMongoId().withMessage('Valid teacher ID is required'),
    body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const classId = req.params.id;
      const { name, code, teacher, isActive = true } = req.body;
      const schoolId = req.user.school;

      const classData = await Class.findOne({ _id: classId, school: schoolId });

      if (!classData) {
        return res.status(404).json({
          success: false,
          message: 'Class not found'
        });
      }

      // Verify teacher exists and is staff
      const teacherData = await User.findOne({
        _id: teacher,
        school: schoolId,
        role: 'staff',
        isActive: true
      });

      if (!teacherData) {
        return res.status(400).json({
          success: false,
          message: 'Invalid teacher'
        });
      }

      const subjectData = { name, code, teacher, isActive };
      classData.addSubject(subjectData);
      await classData.save();

      const updatedClass = await Class.findById(classId)
        .populate('classTeacher', 'name email phone')
        .populate('subjects.teacher', 'name email phone')
        .populate('students', 'name email phone');

      res.json({
        success: true,
        message: 'Subject added to class successfully',
        data: updatedClass
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error adding subject to class',
        error: error.message
      });
    }
  }
);

// Remove subject from class
router.delete('/:id/subjects/:subjectCode',
  authenticate,
  authorize(['admin']),
  [
    param('id').isMongoId().withMessage('Invalid class ID'),
    param('subjectCode').isString().trim().notEmpty().withMessage('Subject code is required'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const classId = req.params.id;
      const subjectCode = req.params.subjectCode;
      const schoolId = req.user.school;

      const classData = await Class.findOne({ _id: classId, school: schoolId });

      if (!classData) {
        return res.status(404).json({
          success: false,
          message: 'Class not found'
        });
      }

      classData.removeSubject(subjectCode);
      await classData.save();

      const updatedClass = await Class.findById(classId)
        .populate('classTeacher', 'name email phone')
        .populate('subjects.teacher', 'name email phone')
        .populate('students', 'name email phone');

      res.json({
        success: true,
        message: 'Subject removed from class successfully',
        data: updatedClass
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error removing subject from class',
        error: error.message
      });
    }
  }
);

// Get class statistics
router.get('/:id/stats',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('id').isMongoId().withMessage('Invalid class ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const classId = req.params.id;
      const schoolId = req.user.school;

      const classData = await Class.findOne({ _id: classId, school: schoolId })
        .populate('students', 'name email phone');

      if (!classData) {
        return res.status(404).json({
          success: false,
          message: 'Class not found'
        });
      }

      const stats = {
        totalStudents: classData.students.length,
        maxStudents: classData.maxStudents,
        availableSeats: classData.availableSeats,
        isFull: classData.isFull(),
        totalSubjects: classData.subjects.length,
        activeSubjects: classData.subjects.filter(subject => subject.isActive).length,
        classTeacher: classData.classTeacher,
        schedule: classData.schedule,
        roomNumber: classData.roomNumber,
        capacity: classData.capacity
      };

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching class statistics',
        error: error.message
      });
    }
  }
);

module.exports = router; 