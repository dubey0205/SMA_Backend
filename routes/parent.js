const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect, restrictTo } = require('../utils/auth');
const { sendOTPEmail, sendWelcomeEmail, sendApprovalNotification } = require('../utils/email');
const { sendOTPSMS, sendWelcomeSMS, sendApprovalSMS } = require('../utils/sms');
const { validateParentRegistration } = require('../middleware/validation');

// @desc    Register new parent
// @route   POST /api/parent/register
// @access  Private (Admin, Staff) or Public (with student registration number)
const registerParent = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      password,
      roleData,
      studentRegistrationNumber
    } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [
        { email: email.toLowerCase() },
        { phone: phone }
      ]
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User with this email or phone already exists'
      });
    }

    // If student registration number is provided, verify it exists
    let studentId = null;
    if (studentRegistrationNumber) {
      const student = await User.findOne({
        'roleData.student.registrationNumber': studentRegistrationNumber,
        role: 'student',
        school: req.user ? req.user.school : req.body.schoolId
      });

      if (!student) {
        return res.status(400).json({
          success: false,
          message: 'Student with this registration number not found'
        });
      }
      studentId = student._id;
    }

    // Create parent user
    const parent = await User.create({
      name,
      email,
      phone,
      password,
      role: 'parent',
      school: req.user ? req.user.school : req.body.schoolId,
      roleData: {
        parent: {
          ...roleData.parent,
          children: studentId ? [studentId] : []
        }
      }
    });

    // If student exists, update student's parents array
    if (studentId) {
      await User.findByIdAndUpdate(studentId, {
        $push: { 'roleData.student.parents': parent._id }
      });
    }

    // Generate OTP for verification
    const emailOTP = parent.generateOTP('email');
    const phoneOTP = parent.generateOTP('phone');
    await parent.save();

    // Send OTP notifications
    await sendOTPEmail(email, emailOTP, name);
    await sendOTPSMS(phone, phoneOTP, name);

    res.status(201).json({
      success: true,
      message: 'Parent registered successfully. Please verify email and phone.',
      data: {
        parent: {
          id: parent._id,
          name: parent.name,
          email: parent.email,
          phone: parent.phone,
          status: parent.status
        }
      }
    });
  } catch (error) {
    console.error('Parent registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to register parent. Please try again.'
    });
  }
};

// @desc    Get all parents
// @route   GET /api/parent
// @access  Private (Admin, Staff)
const getParents = async (req, res) => {
  try {
    const { status, search, page = 1, limit = 10 } = req.query;
    
    // Build filter
    const filter = { 
      school: req.user.school,
      role: 'parent'
    };
    
    if (status) {
      filter.status = status;
    }
    
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } }
      ];
    }
    
    // Pagination
    const skip = (page - 1) * limit;
    
    // Get parents
    const parents = await User.find(filter)
      .populate('school', 'name')
      .populate('roleData.parent.children', 'name roleData.student.class roleData.student.rollNumber')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select('-password');
    
    // Get total count
    const total = await User.countDocuments(filter);
    
    res.status(200).json({
      success: true,
      data: {
        parents,
        pagination: {
          current: parseInt(page),
          total: Math.ceil(total / limit),
          totalParents: total,
          hasNext: skip + parents.length < total,
          hasPrev: page > 1
        }
      }
    });
  } catch (error) {
    console.error('Get parents error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get parents'
    });
  }
};

// @desc    Get single parent
// @route   GET /api/parent/:id
// @access  Private (Admin, Staff, Parent - own profile)
const getParent = async (req, res) => {
  try {
    const parent = await User.findOne({
      _id: req.params.id,
      role: 'parent',
      school: req.user.school
    })
    .populate('school', 'name')
    .populate('roleData.parent.children', 'name roleData.student.class roleData.student.rollNumber roleData.student.dateOfBirth')
    .select('-password');
    
    if (!parent) {
      return res.status(404).json({
        success: false,
        message: 'Parent not found'
      });
    }
    
    // Check if user can access this profile
    if (req.user.role === 'parent' && req.user._id.toString() !== req.params.id) {
      return res.status(403).json({
        success: false,
        message: 'You can only view your own profile'
      });
    }
    
    res.status(200).json({
      success: true,
      data: {
        parent
      }
    });
  } catch (error) {
    console.error('Get parent error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get parent'
    });
  }
};

// @desc    Update parent
// @route   PUT /api/parent/:id
// @access  Private (Admin, Staff, Parent - own profile)
const updateParent = async (req, res) => {
  try {
    const parent = await User.findOne({
      _id: req.params.id,
      role: 'parent',
      school: req.user.school
    });
    
    if (!parent) {
      return res.status(404).json({
        success: false,
        message: 'Parent not found'
      });
    }
    
    // Check if user can update this profile
    if (req.user.role === 'parent' && req.user._id.toString() !== req.params.id) {
      return res.status(403).json({
        success: false,
        message: 'You can only update your own profile'
      });
    }
    
    // Update parent
    const updatedParent = await User.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true
      }
    ).populate('school', 'name').populate('roleData.parent.children', 'name roleData.student.class roleData.student.rollNumber').select('-password');
    
    res.status(200).json({
      success: true,
      message: 'Parent updated successfully',
      data: {
        parent: updatedParent
      }
    });
  } catch (error) {
    console.error('Update parent error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update parent'
    });
  }
};

// @desc    Approve/Reject parent
// @route   PUT /api/parent/:id/approve
// @access  Private (Admin, Staff)
const approveParent = async (req, res) => {
  try {
    const { status, reason } = req.body;
    
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be either approved or rejected'
      });
    }
    
    const parent = await User.findOne({
      _id: req.params.id,
      role: 'parent',
      school: req.user.school
    });
    
    if (!parent) {
      return res.status(404).json({
        success: false,
        message: 'Parent not found'
      });
    }
    
    parent.status = status;
    if (reason) {
      parent.approvalReason = reason;
    }
    
    await parent.save();
    
    // Send notification
    await sendApprovalNotification(parent.email, parent.name, status, 'Parent');
    await sendApprovalSMS(parent.phone, parent.name, status, 'Parent');
    
    // Send welcome notification if approved
    if (status === 'approved') {
      await sendWelcomeEmail(parent.email, parent.name, 'Parent');
      await sendWelcomeSMS(parent.phone, parent.name, 'Parent');
    }
    
    res.status(200).json({
      success: true,
      message: `Parent ${status} successfully`,
      data: {
        parent: {
          id: parent._id,
          name: parent.name,
          email: parent.email,
          status: parent.status
        }
      }
    });
  } catch (error) {
    console.error('Approve parent error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to approve parent'
    });
  }
};

// @desc    Get parent dashboard
// @route   GET /api/parent/dashboard
// @access  Private (Parent only)
const getParentDashboard = async (req, res) => {
  try {
    const parentId = req.user.id;
    
    // Get parent details with children
    const parent = await User.findById(parentId)
      .populate('school', 'name')
      .populate('roleData.parent.children', 'name roleData.student.class roleData.student.rollNumber roleData.student.section')
      .select('-password');
    
    // Get children's recent activities (placeholder for future features)
    const childrenActivities = [];
    
    res.status(200).json({
      success: true,
      data: {
        parent,
        childrenActivities
      }
    });
  } catch (error) {
    console.error('Get parent dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get dashboard data'
    });
  }
};

// @desc    Get parent profile
// @route   GET /api/parent/profile
// @access  Private (Parent only)
const getParentProfile = async (req, res) => {
  try {
    const parent = await User.findById(req.user.id)
      .populate('school', 'name address affiliationBoard')
      .populate('roleData.parent.children', 'name roleData.student.class roleData.student.rollNumber roleData.student.dateOfBirth')
      .select('-password');
    
    res.status(200).json({
      success: true,
      data: {
        parent
      }
    });
  } catch (error) {
    console.error('Get parent profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get parent profile'
    });
  }
};

// @desc    Update parent profile
// @route   PUT /api/parent/profile
// @access  Private (Parent only)
const updateParentProfile = async (req, res) => {
  try {
    const { name, email, phone, roleData } = req.body;
    
    // Check if email is already taken by another user
    if (email && email !== req.user.email) {
      const existingUser = await User.findOne({ 
        email: email.toLowerCase(),
        _id: { $ne: req.user.id }
      });
      
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: 'Email is already taken'
        });
      }
    }
    
    // Check if phone is already taken by another user
    if (phone && phone !== req.user.phone) {
      const existingUser = await User.findOne({ 
        phone: phone,
        _id: { $ne: req.user.id }
      });
      
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: 'Phone number is already taken'
        });
      }
    }
    
    const updateData = { name, email, phone };
    if (roleData && roleData.parent) {
      updateData.roleData = { parent: roleData.parent };
    }
    
    const updatedParent = await User.findByIdAndUpdate(
      req.user.id,
      updateData,
      {
        new: true,
        runValidators: true
      }
    ).populate('school', 'name').populate('roleData.parent.children', 'name roleData.student.class roleData.student.rollNumber').select('-password');
    
    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        parent: updatedParent
      }
    });
  } catch (error) {
    console.error('Update parent profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile'
    });
  }
};

// Routes
router.post('/register', protect, restrictTo('admin', 'staff'), validateParentRegistration, registerParent);
router.get('/', protect, restrictTo('admin', 'staff'), getParents);
router.get('/dashboard', protect, restrictTo('parent'), getParentDashboard);
router.get('/profile', protect, restrictTo('parent'), getParentProfile);
router.put('/profile', protect, restrictTo('parent'), updateParentProfile);
router.get('/:id', protect, restrictTo('admin', 'staff', 'parent'), getParent);
router.put('/:id', protect, restrictTo('admin', 'staff', 'parent'), updateParent);
router.put('/:id/approve', protect, restrictTo('admin', 'staff'), approveParent);

module.exports = router; 