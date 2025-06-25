const express = require('express');
const router = express.Router();
const { body, param, query } = require('express-validator');
const { validateRequest } = require('../middleware/validation');
const { authenticate, authorize } = require('../utils/auth');
const { FeeStructure, StudentFee, PaymentHistory } = require('../models/Fee');
const Class = require('../models/Class');
const User = require('../models/User');

// ==================== FEE STRUCTURE ROUTES ====================

// Get all fee structures for a school
router.get('/structures',
  authenticate,
  authorize(['admin', 'staff']),
  [
    query('classId').optional().isMongoId().withMessage('Invalid class ID'),
    query('academicYear').optional().isString().trim(),
    query('isActive').optional().isBoolean(),
    validateRequest
  ],
  async (req, res) => {
    try {
      const { classId, academicYear, isActive } = req.query;
      const schoolId = req.user.school;

      let query = { school: schoolId };
      
      if (classId) query.class = classId;
      if (academicYear) query.academicYear = academicYear;
      if (isActive !== undefined) query.isActive = isActive;

      const feeStructures = await FeeStructure.find(query)
        .populate('class', 'name section')
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 });

      res.json({
        success: true,
        data: feeStructures,
        count: feeStructures.length
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching fee structures',
        error: error.message
      });
    }
  }
);

// Get a specific fee structure
router.get('/structures/:id',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('id').isMongoId().withMessage('Invalid fee structure ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const structureId = req.params.id;
      const schoolId = req.user.school;

      const feeStructure = await FeeStructure.findOne({ _id: structureId, school: schoolId })
        .populate('class', 'name section')
        .populate('createdBy', 'name email');

      if (!feeStructure) {
        return res.status(404).json({
          success: false,
          message: 'Fee structure not found'
        });
      }

      res.json({
        success: true,
        data: feeStructure
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching fee structure',
        error: error.message
      });
    }
  }
);

// Create a new fee structure
router.post('/structures',
  authenticate,
  authorize(['admin']),
  [
    body('name').isString().trim().isLength({ min: 1, max: 100 }).withMessage('Fee structure name is required and must be 1-100 characters'),
    body('class').isMongoId().withMessage('Valid class ID is required'),
    body('academicYear').isString().trim().notEmpty().withMessage('Academic year is required'),
    body('feeTypes').isArray({ min: 1 }).withMessage('At least one fee type is required'),
    body('feeTypes.*.name').isString().trim().notEmpty().withMessage('Fee type name is required'),
    body('feeTypes.*.amount').isFloat({ min: 0 }).withMessage('Fee amount must be a positive number'),
    body('feeTypes.*.frequency').isIn(['monthly', 'quarterly', 'half-yearly', 'yearly', 'one-time']).withMessage('Invalid fee frequency'),
    body('feeTypes.*.dueDate').isISO8601().withMessage('Valid due date is required'),
    body('feeTypes.*.isOptional').optional().isBoolean().withMessage('isOptional must be a boolean'),
    body('feeTypes.*.description').optional().isString().trim().isLength({ max: 200 }).withMessage('Description must be 200 characters or less'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const schoolId = req.user.school;
      const {
        name,
        class: classId,
        academicYear,
        feeTypes
      } = req.body;

      // Verify class exists
      const classData = await Class.findOne({ _id: classId, school: schoolId });
      if (!classData) {
        return res.status(404).json({
          success: false,
          message: 'Class not found'
        });
      }

      // Check if fee structure already exists for this class and academic year
      const existingStructure = await FeeStructure.findOne({
        school: schoolId,
        class: classId,
        academicYear
      });

      if (existingStructure) {
        return res.status(400).json({
          success: false,
          message: 'Fee structure already exists for this class and academic year'
        });
      }

      const newFeeStructure = new FeeStructure({
        school: schoolId,
        name,
        class: classId,
        academicYear,
        feeTypes,
        createdBy: req.user.id
      });

      await newFeeStructure.save();

      const populatedStructure = await FeeStructure.findById(newFeeStructure._id)
        .populate('class', 'name section')
        .populate('createdBy', 'name email');

      res.status(201).json({
        success: true,
        message: 'Fee structure created successfully',
        data: populatedStructure
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error creating fee structure',
        error: error.message
      });
    }
  }
);

// Update fee structure
router.put('/structures/:id',
  authenticate,
  authorize(['admin']),
  [
    param('id').isMongoId().withMessage('Invalid fee structure ID'),
    body('name').optional().isString().trim().isLength({ min: 1, max: 100 }).withMessage('Fee structure name must be 1-100 characters'),
    body('feeTypes').optional().isArray({ min: 1 }).withMessage('At least one fee type is required'),
    body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const structureId = req.params.id;
      const schoolId = req.user.school;
      const updateData = req.body;

      const feeStructure = await FeeStructure.findOne({ _id: structureId, school: schoolId });

      if (!feeStructure) {
        return res.status(404).json({
          success: false,
          message: 'Fee structure not found'
        });
      }

      const updatedStructure = await FeeStructure.findByIdAndUpdate(
        structureId,
        updateData,
        { new: true, runValidators: true }
      ).populate('class', 'name section')
       .populate('createdBy', 'name email');

      res.json({
        success: true,
        message: 'Fee structure updated successfully',
        data: updatedStructure
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error updating fee structure',
        error: error.message
      });
    }
  }
);

// Delete fee structure
router.delete('/structures/:id',
  authenticate,
  authorize(['admin']),
  [
    param('id').isMongoId().withMessage('Invalid fee structure ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const structureId = req.params.id;
      const schoolId = req.user.school;

      const feeStructure = await FeeStructure.findOne({ _id: structureId, school: schoolId });

      if (!feeStructure) {
        return res.status(404).json({
          success: false,
          message: 'Fee structure not found'
        });
      }

      // Check if any students are using this fee structure
      const studentFees = await StudentFee.findOne({ feeStructure: structureId });
      if (studentFees) {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete fee structure. Students are already assigned to it.'
        });
      }

      await FeeStructure.findByIdAndDelete(structureId);

      res.json({
        success: true,
        message: 'Fee structure deleted successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error deleting fee structure',
        error: error.message
      });
    }
  }
);

// ==================== STUDENT FEE ROUTES ====================

// Get student fees
router.get('/students',
  authenticate,
  authorize(['admin', 'staff']),
  [
    query('studentId').optional().isMongoId().withMessage('Invalid student ID'),
    query('classId').optional().isMongoId().withMessage('Invalid class ID'),
    query('academicYear').optional().isString().trim(),
    query('paymentStatus').optional().isIn(['pending', 'partial', 'paid', 'overdue']),
    validateRequest
  ],
  async (req, res) => {
    try {
      const { studentId, classId, academicYear, paymentStatus } = req.query;
      const schoolId = req.user.school;

      let query = { school: schoolId };
      
      if (studentId) query.student = studentId;
      if (classId) query.class = classId;
      if (academicYear) query.academicYear = academicYear;
      if (paymentStatus) query.paymentStatus = paymentStatus;

      const studentFees = await StudentFee.find(query)
        .populate('student', 'name email phone')
        .populate('class', 'name section')
        .populate('feeStructure', 'name')
        .sort({ createdAt: -1 });

      res.json({
        success: true,
        data: studentFees,
        count: studentFees.length
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching student fees',
        error: error.message
      });
    }
  }
);

// Get specific student fee
router.get('/students/:id',
  authenticate,
  authorize(['admin', 'staff', 'student', 'parent']),
  [
    param('id').isMongoId().withMessage('Invalid student fee ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const feeId = req.params.id;
      const schoolId = req.user.school;

      const studentFee = await StudentFee.findOne({ _id: feeId, school: schoolId })
        .populate('student', 'name email phone')
        .populate('class', 'name section')
        .populate('feeStructure', 'name feeTypes');

      if (!studentFee) {
        return res.status(404).json({
          success: false,
          message: 'Student fee not found'
        });
      }

      // Check access permissions
      if (req.user.role === 'student' && req.user.id !== studentFee.student._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      if (req.user.role === 'parent') {
        const student = await User.findOne({
          _id: studentFee.student._id,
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

      res.json({
        success: true,
        data: studentFee
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching student fee',
        error: error.message
      });
    }
  }
);

// Assign fee structure to student
router.post('/students',
  authenticate,
  authorize(['admin', 'staff']),
  [
    body('studentId').isMongoId().withMessage('Valid student ID is required'),
    body('feeStructureId').isMongoId().withMessage('Valid fee structure ID is required'),
    body('academicYear').isString().trim().notEmpty().withMessage('Academic year is required'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const { studentId, feeStructureId, academicYear } = req.body;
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

      // Verify fee structure exists
      const feeStructure = await FeeStructure.findOne({
        _id: feeStructureId,
        school: schoolId,
        isActive: true
      });

      if (!feeStructure) {
        return res.status(404).json({
          success: false,
          message: 'Fee structure not found'
        });
      }

      // Check if student already has fee structure for this academic year
      const existingStudentFee = await StudentFee.findOne({
        school: schoolId,
        student: studentId,
        academicYear
      });

      if (existingStudentFee) {
        return res.status(400).json({
          success: false,
          message: 'Student already has a fee structure for this academic year'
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

      // Create fee details from fee structure
      const feeDetails = feeStructure.feeTypes.map(feeType => ({
        feeType: feeType.name,
        amount: feeType.amount,
        dueDate: feeType.dueDate,
        status: 'pending',
        paidAmount: 0
      }));

      const newStudentFee = new StudentFee({
        school: schoolId,
        student: studentId,
        class: classData._id,
        feeStructure: feeStructureId,
        academicYear,
        feeDetails,
        totalAmount: feeStructure.totalAmount
      });

      await newStudentFee.save();

      const populatedStudentFee = await StudentFee.findById(newStudentFee._id)
        .populate('student', 'name email phone')
        .populate('class', 'name section')
        .populate('feeStructure', 'name');

      res.status(201).json({
        success: true,
        message: 'Fee structure assigned to student successfully',
        data: populatedStudentFee
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error assigning fee structure to student',
        error: error.message
      });
    }
  }
);

// Add payment to student fee
router.post('/students/:id/payments',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('id').isMongoId().withMessage('Invalid student fee ID'),
    body('feeType').isString().trim().notEmpty().withMessage('Fee type is required'),
    body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be a positive number'),
    body('paymentMethod').isIn(['cash', 'cheque', 'online', 'bank_transfer']).withMessage('Invalid payment method'),
    body('receiptNumber').isString().trim().notEmpty().withMessage('Receipt number is required'),
    body('remarks').optional().isString().trim().isLength({ max: 200 }).withMessage('Remarks must be 200 characters or less'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const feeId = req.params.id;
      const { feeType, amount, paymentMethod, receiptNumber, remarks } = req.body;
      const schoolId = req.user.school;

      const studentFee = await StudentFee.findOne({ _id: feeId, school: schoolId });

      if (!studentFee) {
        return res.status(404).json({
          success: false,
          message: 'Student fee not found'
        });
      }

      // Check if receipt number already exists
      const existingPayment = await PaymentHistory.findOne({ receiptNumber });
      if (existingPayment) {
        return res.status(400).json({
          success: false,
          message: 'Receipt number already exists'
        });
      }

      // Add payment to student fee
      studentFee.addPayment(feeType, amount, paymentMethod, receiptNumber, req.user.id, remarks);
      await studentFee.save();

      // Create payment history record
      const paymentHistory = new PaymentHistory({
        school: schoolId,
        student: studentFee.student,
        studentFee: feeId,
        feeType,
        amount,
        paymentMethod,
        receiptNumber,
        collectedBy: req.user.id,
        remarks
      });

      await paymentHistory.save();

      const updatedStudentFee = await StudentFee.findById(feeId)
        .populate('student', 'name email phone')
        .populate('class', 'name section')
        .populate('feeStructure', 'name');

      res.json({
        success: true,
        message: 'Payment added successfully',
        data: updatedStudentFee
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error adding payment',
        error: error.message
      });
    }
  }
);

// Get payment history
router.get('/payments',
  authenticate,
  authorize(['admin', 'staff']),
  [
    query('studentId').optional().isMongoId().withMessage('Invalid student ID'),
    query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
    query('endDate').optional().isISO8601().withMessage('Valid end date is required'),
    query('paymentMethod').optional().isIn(['cash', 'cheque', 'online', 'bank_transfer']),
    validateRequest
  ],
  async (req, res) => {
    try {
      const { studentId, startDate, endDate, paymentMethod } = req.query;
      const schoolId = req.user.school;

      let query = { school: schoolId };
      
      if (studentId) query.student = studentId;
      if (paymentMethod) query.paymentMethod = paymentMethod;
      if (startDate && endDate) {
        query.paymentDate = {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        };
      }

      const payments = await PaymentHistory.find(query)
        .populate('student', 'name email phone')
        .populate('collectedBy', 'name email')
        .sort({ paymentDate: -1 });

      res.json({
        success: true,
        data: payments,
        count: payments.length
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching payment history',
        error: error.message
      });
    }
  }
);

// Get fee summary
router.get('/summary',
  authenticate,
  authorize(['admin', 'staff']),
  [
    query('academicYear').optional().isString().trim(),
    validateRequest
  ],
  async (req, res) => {
    try {
      const { academicYear } = req.query;
      const schoolId = req.user.school;

      const summary = await StudentFee.getFeeSummary(schoolId, academicYear);

      res.json({
        success: true,
        data: summary[0] || {
          totalStudents: 0,
          totalAmount: 0,
          totalPaid: 0,
          totalPending: 0,
          totalOverdue: 0,
          paidStudents: 0,
          partialStudents: 0,
          pendingStudents: 0,
          overdueStudents: 0
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching fee summary',
        error: error.message
      });
    }
  }
);

// Get overdue fees
router.get('/overdue',
  authenticate,
  authorize(['admin', 'staff']),
  [
    query('days').optional().isInt({ min: 1 }).withMessage('Days must be a positive integer'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const { days = 30 } = req.query;
      const schoolId = req.user.school;

      const overdueFees = await StudentFee.getOverdueFees(schoolId, parseInt(days));

      res.json({
        success: true,
        data: overdueFees,
        count: overdueFees.length
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching overdue fees',
        error: error.message
      });
    }
  }
);

// Generate fee receipt
router.get('/students/:id/receipt',
  authenticate,
  authorize(['admin', 'staff', 'student', 'parent']),
  [
    param('id').isMongoId().withMessage('Invalid student fee ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const feeId = req.params.id;
      const schoolId = req.user.school;

      const studentFee = await StudentFee.findOne({ _id: feeId, school: schoolId })
        .populate('student', 'name email phone')
        .populate('class', 'name section')
        .populate('feeStructure', 'name');

      if (!studentFee) {
        return res.status(404).json({
          success: false,
          message: 'Student fee not found'
        });
      }

      // Check access permissions
      if (req.user.role === 'student' && req.user.id !== studentFee.student._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      if (req.user.role === 'parent') {
        const student = await User.findOne({
          _id: studentFee.student._id,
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

      const receipt = studentFee.generateReceipt();

      res.json({
        success: true,
        data: receipt
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error generating receipt',
        error: error.message
      });
    }
  }
);

module.exports = router; 