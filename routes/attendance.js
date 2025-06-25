const express = require('express');
const router = express.Router();
const { body, param, query } = require('express-validator');
const { validateRequest } = require('../middleware/validation');
const { authenticate, authorize } = require('../utils/auth');
const Attendance = require('../models/Attendance');
const Class = require('../models/Class');
const User = require('../models/User');

// Get attendance for a specific date and class
router.get('/class/:classId',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('classId').isMongoId().withMessage('Invalid class ID'),
    query('date').isISO8601().withMessage('Valid date is required'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const classId = req.params.classId;
      const date = new Date(req.query.date);
      const schoolId = req.user.school;

      // Verify class exists and user has access
      const classData = await Class.findOne({ _id: classId, school: schoolId });
      if (!classData) {
        return res.status(404).json({
          success: false,
          message: 'Class not found'
        });
      }

      // Check if user is class teacher or admin
      if (req.user.role === 'staff' && classData.classTeacher.toString() !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Only class teacher can view attendance.'
        });
      }

      let attendance = await Attendance.findOne({
        school: schoolId,
        class: classId,
        date: {
          $gte: new Date(date.setHours(0, 0, 0, 0)),
          $lt: new Date(date.setHours(23, 59, 59, 999))
        }
      }).populate('records.student', 'name email phone')
        .populate('records.markedBy', 'name');

      if (!attendance) {
        // Create new attendance record if it doesn't exist
        attendance = new Attendance({
          school: schoolId,
          class: classId,
          date: date,
          totalStudents: classData.students.length,
          records: []
        });
      }

      res.json({
        success: true,
        data: attendance
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching attendance',
        error: error.message
      });
    }
  }
);

// Mark attendance for a class
router.post('/class/:classId',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('classId').isMongoId().withMessage('Invalid class ID'),
    body('date').isISO8601().withMessage('Valid date is required'),
    body('records').isArray().withMessage('Records must be an array'),
    body('records.*.studentId').isMongoId().withMessage('Valid student ID is required'),
    body('records.*.status').isIn(['present', 'absent', 'late', 'half-day', 'leave']).withMessage('Invalid attendance status'),
    body('records.*.remarks').optional().isString().trim().isLength({ max: 200 }).withMessage('Remarks must be 200 characters or less'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const classId = req.params.classId;
      const { date, records } = req.body;
      const schoolId = req.user.school;

      // Verify class exists and user has access
      const classData = await Class.findOne({ _id: classId, school: schoolId });
      if (!classData) {
        return res.status(404).json({
          success: false,
          message: 'Class not found'
        });
      }

      // Check if user is class teacher or admin
      if (req.user.role === 'staff' && classData.classTeacher.toString() !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Only class teacher can mark attendance.'
        });
      }

      // Check if attendance is already locked
      const existingAttendance = await Attendance.findOne({
        school: schoolId,
        class: classId,
        date: {
          $gte: new Date(new Date(date).setHours(0, 0, 0, 0)),
          $lt: new Date(new Date(date).setHours(23, 59, 59, 999))
        }
      });

      if (existingAttendance && existingAttendance.isLocked) {
        return res.status(400).json({
          success: false,
          message: 'Attendance is locked and cannot be modified'
        });
      }

      // Verify all students belong to this class
      const studentIds = records.map(record => record.studentId);
      const validStudents = classData.students.filter(studentId => 
        studentIds.includes(studentId.toString())
      );

      if (validStudents.length !== studentIds.length) {
        return res.status(400).json({
          success: false,
          message: 'Some students do not belong to this class'
        });
      }

      let attendance;
      if (existingAttendance) {
        attendance = existingAttendance;
      } else {
        attendance = new Attendance({
          school: schoolId,
          class: classId,
          date: new Date(date),
          totalStudents: classData.students.length
        });
      }

      // Update attendance records
      for (const record of records) {
        attendance.addRecord(
          record.studentId,
          record.status,
          req.user.id,
          record.remarks || ''
        );
      }

      await attendance.save();

      const populatedAttendance = await Attendance.findById(attendance._id)
        .populate('records.student', 'name email phone')
        .populate('records.markedBy', 'name');

      res.json({
        success: true,
        message: 'Attendance marked successfully',
        data: populatedAttendance
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error marking attendance',
        error: error.message
      });
    }
  }
);

// Update attendance record
router.put('/class/:classId/student/:studentId',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('classId').isMongoId().withMessage('Invalid class ID'),
    param('studentId').isMongoId().withMessage('Invalid student ID'),
    body('date').isISO8601().withMessage('Valid date is required'),
    body('status').isIn(['present', 'absent', 'late', 'half-day', 'leave']).withMessage('Invalid attendance status'),
    body('remarks').optional().isString().trim().isLength({ max: 200 }).withMessage('Remarks must be 200 characters or less'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const classId = req.params.classId;
      const studentId = req.params.studentId;
      const { date, status, remarks } = req.body;
      const schoolId = req.user.school;

      // Verify class exists and user has access
      const classData = await Class.findOne({ _id: classId, school: schoolId });
      if (!classData) {
        return res.status(404).json({
          success: false,
          message: 'Class not found'
        });
      }

      // Check if user is class teacher or admin
      if (req.user.role === 'staff' && classData.classTeacher.toString() !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Only class teacher can update attendance.'
        });
      }

      // Verify student belongs to this class
      if (!classData.students.includes(studentId)) {
        return res.status(400).json({
          success: false,
          message: 'Student does not belong to this class'
        });
      }

      const attendance = await Attendance.findOne({
        school: schoolId,
        class: classId,
        date: {
          $gte: new Date(new Date(date).setHours(0, 0, 0, 0)),
          $lt: new Date(new Date(date).setHours(23, 59, 59, 999))
        }
      });

      if (!attendance) {
        return res.status(404).json({
          success: false,
          message: 'Attendance record not found for this date'
        });
      }

      if (attendance.isLocked) {
        return res.status(400).json({
          success: false,
          message: 'Attendance is locked and cannot be modified'
        });
      }

      attendance.updateRecord(studentId, status, remarks);
      await attendance.save();

      const populatedAttendance = await Attendance.findById(attendance._id)
        .populate('records.student', 'name email phone')
        .populate('records.markedBy', 'name');

      res.json({
        success: true,
        message: 'Attendance updated successfully',
        data: populatedAttendance
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error updating attendance',
        error: error.message
      });
    }
  }
);

// Lock/unlock attendance
router.patch('/class/:classId/lock',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('classId').isMongoId().withMessage('Invalid class ID'),
    body('date').isISO8601().withMessage('Valid date is required'),
    body('lock').isBoolean().withMessage('Lock status must be a boolean'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const classId = req.params.classId;
      const { date, lock } = req.body;
      const schoolId = req.user.school;

      // Verify class exists and user has access
      const classData = await Class.findOne({ _id: classId, school: schoolId });
      if (!classData) {
        return res.status(404).json({
          success: false,
          message: 'Class not found'
        });
      }

      // Check if user is class teacher or admin
      if (req.user.role === 'staff' && classData.classTeacher.toString() !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Only class teacher can lock/unlock attendance.'
        });
      }

      const attendance = await Attendance.findOne({
        school: schoolId,
        class: classId,
        date: {
          $gte: new Date(new Date(date).setHours(0, 0, 0, 0)),
          $lt: new Date(new Date(date).setHours(23, 59, 59, 999))
        }
      });

      if (!attendance) {
        return res.status(404).json({
          success: false,
          message: 'Attendance record not found for this date'
        });
      }

      if (lock) {
        attendance.lockAttendance(req.user.id);
      } else {
        attendance.unlockAttendance();
      }

      await attendance.save();

      res.json({
        success: true,
        message: `Attendance ${lock ? 'locked' : 'unlocked'} successfully`,
        data: attendance
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error updating attendance lock status',
        error: error.message
      });
    }
  }
);

// Get attendance summary for a date range
router.get('/summary',
  authenticate,
  authorize(['admin', 'staff']),
  [
    query('startDate').isISO8601().withMessage('Valid start date is required'),
    query('endDate').isISO8601().withMessage('Valid end date is required'),
    query('classId').optional().isMongoId().withMessage('Invalid class ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const { startDate, endDate, classId } = req.query;
      const schoolId = req.user.school;

      const summary = await Attendance.getAttendanceSummary(
        schoolId,
        new Date(startDate),
        new Date(endDate),
        classId
      );

      res.json({
        success: true,
        data: summary[0] || {
          totalDays: 0,
          totalPresent: 0,
          totalAbsent: 0,
          totalLate: 0,
          totalHalfDay: 0,
          totalLeave: 0,
          averageAttendance: 0
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching attendance summary',
        error: error.message
      });
    }
  }
);

// Get student attendance for a date range
router.get('/student/:studentId',
  authenticate,
  authorize(['admin', 'staff', 'student', 'parent']),
  [
    param('studentId').isMongoId().withMessage('Invalid student ID'),
    query('startDate').isISO8601().withMessage('Valid start date is required'),
    query('endDate').isISO8601().withMessage('Valid end date is required'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const studentId = req.params.studentId;
      const { startDate, endDate } = req.query;
      const schoolId = req.user.school;

      // Check access permissions
      if (req.user.role === 'student' && req.user.id !== studentId) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      if (req.user.role === 'parent') {
        // Check if student is linked to this parent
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

      const attendance = await Attendance.getStudentAttendance(
        schoolId,
        studentId,
        new Date(startDate),
        new Date(endDate)
      );

      res.json({
        success: true,
        data: attendance
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching student attendance',
        error: error.message
      });
    }
  }
);

// Get attendance report for a class
router.get('/report/class/:classId',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('classId').isMongoId().withMessage('Invalid class ID'),
    query('startDate').isISO8601().withMessage('Valid start date is required'),
    query('endDate').isISO8601().withMessage('Valid end date is required'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const classId = req.params.classId;
      const { startDate, endDate } = req.query;
      const schoolId = req.user.school;

      // Verify class exists and user has access
      const classData = await Class.findOne({ _id: classId, school: schoolId });
      if (!classData) {
        return res.status(404).json({
          success: false,
          message: 'Class not found'
        });
      }

      // Check if user is class teacher or admin
      if (req.user.role === 'staff' && classData.classTeacher.toString() !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Only class teacher can view attendance report.'
        });
      }

      const attendanceRecords = await Attendance.find({
        school: schoolId,
        class: classId,
        date: {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        }
      }).populate('records.student', 'name email phone')
        .sort({ date: 1 });

      // Calculate student-wise attendance summary
      const studentAttendance = {};
      
      for (const record of attendanceRecords) {
        for (const studentRecord of record.records) {
          const studentId = studentRecord.student._id.toString();
          
          if (!studentAttendance[studentId]) {
            studentAttendance[studentId] = {
              student: studentRecord.student,
              totalDays: 0,
              present: 0,
              absent: 0,
              late: 0,
              halfDay: 0,
              leave: 0,
              percentage: 0
            };
          }
          
          studentAttendance[studentId].totalDays++;
          
          switch (studentRecord.status) {
            case 'present':
              studentAttendance[studentId].present++;
              break;
            case 'absent':
              studentAttendance[studentId].absent++;
              break;
            case 'late':
              studentAttendance[studentId].late++;
              break;
            case 'half-day':
              studentAttendance[studentId].halfDay++;
              break;
            case 'leave':
              studentAttendance[studentId].leave++;
              break;
          }
        }
      }

      // Calculate percentages
      Object.values(studentAttendance).forEach(student => {
        student.percentage = student.totalDays > 0 
          ? Math.round(((student.present + student.late + student.halfDay) / student.totalDays) * 100)
          : 0;
      });

      res.json({
        success: true,
        data: {
          class: classData,
          dateRange: { startDate, endDate },
          totalDays: attendanceRecords.length,
          studentAttendance: Object.values(studentAttendance),
          summary: await Attendance.getAttendanceSummary(schoolId, new Date(startDate), new Date(endDate), classId)
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error generating attendance report',
        error: error.message
      });
    }
  }
);

module.exports = router; 