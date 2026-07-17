const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect, restrictTo, hasPermission } = require('../utils/auth');
const { sendOTPEmail, sendWelcomeEmail, sendApprovalNotification } = require('../utils/email');
const { sendOTPSMS, sendWelcomeSMS, sendApprovalSMS } = require('../utils/sms');
const { validateStaffRegistration } = require('../middleware/validation');

// @desc    Register new staff member
// @route   POST /api/staff/register
// @access  Private (Admin only)
const registerStaff = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      password,
      roleData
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

    // Create staff user
    const staff = await User.create({
      name,
      email,
      phone,
      password,
      role: 'staff',
      school: req.user.school,
      roleData: {
        staff: roleData.staff || {}
      }
    });

    // Generate OTP for verification
    const emailOTP = staff.generateOTP('email');
    const phoneOTP = staff.generateOTP('phone');
    await staff.save();

    // Send OTP notifications
    await sendOTPEmail(email, emailOTP, name);
    await sendOTPSMS(phone, phoneOTP, name);

    res.status(201).json({
      success: true,
      message: 'Staff member registered successfully. Please verify email and phone.',
      data: {
        staff: {
          id: staff._id,
          name: staff.name,
          email: staff.email,
          phone: staff.phone,
          status: staff.status
        }
      }
    });
  } catch (error) {
    console.error('Staff registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to register staff member. Please try again.'
    });
  }
};

// @desc    Get all staff members
// @route   GET /api/staff
// @access  Private (Admin, Staff)
const getStaffMembers = async (req, res) => {
  try {
    const { status, subRole, search, page = 1, limit = 10 } = req.query;
    
    // Build filter
    const filter = { 
      school: req.user.school,
      role: 'staff'
    };
    
    if (status) {
      filter.status = status;
    }
    
    if (subRole) {
      filter['roleData.staff.subRole'] = subRole;
    }
    
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { 'roleData.staff.employeeId': { $regex: search, $options: 'i' } }
      ];
    }
    
    // Pagination
    const skip = (page - 1) * limit;
    
    // Get staff members
    const staffMembers = await User.find(filter)
      .populate('school', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select('-password');
    
    // Get total count
    const total = await User.countDocuments(filter);
    
    res.status(200).json({
      success: true,
      data: {
        staffMembers,
        pagination: {
          current: parseInt(page),
          total: Math.ceil(total / limit),
          totalStaff: total,
          hasNext: skip + staffMembers.length < total,
          hasPrev: page > 1
        }
      }
    });
  } catch (error) {
    console.error('Get staff members error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get staff members'
    });
  }
};

// @desc    Get single staff member
// @route   GET /api/staff/:id
// @access  Private (Admin, Staff)
const getStaffMember = async (req, res) => {
  try {
    const staffMember = await User.findOne({
      _id: req.params.id,
      role: 'staff',
      school: req.user.school
    })
    .populate('school', 'name')
    .select('-password');
    
    if (!staffMember) {
      return res.status(404).json({
        success: false,
        message: 'Staff member not found'
      });
    }
    
    res.status(200).json({
      success: true,
      data: {
        staffMember
      }
    });
  } catch (error) {
    console.error('Get staff member error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get staff member'
    });
  }
};

// @desc    Update staff member
// @route   PUT /api/staff/:id
// @access  Private (Admin only)
const updateStaffMember = async (req, res) => {
  try {
    const staffMember = await User.findOne({
      _id: req.params.id,
      role: 'staff',
      school: req.user.school
    });
    
    if (!staffMember) {
      return res.status(404).json({
        success: false,
        message: 'Staff member not found'
      });
    }
    
    // Update staff member
    const updatedStaff = await User.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true
      }
    ).populate('school', 'name').select('-password');
    
    res.status(200).json({
      success: true,
      message: 'Staff member updated successfully',
      data: {
        staffMember: updatedStaff
      }
    });
  } catch (error) {
    console.error('Update staff member error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update staff member'
    });
  }
};

// @desc    Approve/Reject staff member
// @route   PUT /api/staff/:id/approve
// @access  Private (Admin only)
const approveStaffMember = async (req, res) => {
  try {
    const { status, reason } = req.body;
    
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be either approved or rejected'
      });
    }
    
    const staffMember = await User.findOne({
      _id: req.params.id,
      role: 'staff',
      school: req.user.school
    });
    
    if (!staffMember) {
      return res.status(404).json({
        success: false,
        message: 'Staff member not found'
      });
    }
    
    staffMember.status = status;
    if (reason) {
      staffMember.approvalReason = reason;
    }
    
    await staffMember.save();
    
    // Send notification
    await sendApprovalNotification(staffMember.email, staffMember.name, status, 'Staff');
    await sendApprovalSMS(staffMember.phone, staffMember.name, status, 'Staff');
    
    // Send welcome notification if approved
    if (status === 'approved') {
      await sendWelcomeEmail(staffMember.email, staffMember.name, 'Staff');
      await sendWelcomeSMS(staffMember.phone, staffMember.name, 'Staff');
    }
    
    res.status(200).json({
      success: true,
      message: `Staff member ${status} successfully`,
      data: {
        staffMember: {
          id: staffMember._id,
          name: staffMember.name,
          email: staffMember.email,
          status: staffMember.status
        }
      }
    });
  } catch (error) {
    console.error('Approve staff member error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to approve staff member'
    });
  }
};

// @desc    Get staff dashboard
// @route   GET /api/staff/dashboard
// @access  Private (Staff only)
const getStaffDashboard = async (req, res) => {
  try {
    const staffId = req.user.id;
    
    // Get staff member details
    const staffMember = await User.findById(staffId)
      .populate('school', 'name')
      .select('-password');
    
    // Get assigned students (if teacher)
    let assignedStudents = [];
    if (staffMember.roleData.staff.subRole === 'teacher') {
      const classes = staffMember.roleData.staff.classes || [];
      if (classes.length > 0) {
        assignedStudents = await User.find({
          role: 'student',
          school: req.user.school,
          'roleData.student.class': { $in: classes }
        })
        .select('name roleData.student.class roleData.student.rollNumber status')
        .limit(10);
      }
    }
    
    // Get recent activities (recently created students/parents)
    const recentUsers = await User.find({
      school: req.user.school,
      role: { $in: ['student', 'parent'] }
    })
    .sort({ createdAt: -1 })
    .limit(5)
    .select('name role status createdAt');
    
    res.status(200).json({
      success: true,
      data: {
        staffMember,
        assignedStudents,
        recentUsers
      }
    });
  } catch (error) {
    console.error('Get staff dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get dashboard data'
    });
  }
};

// @desc    Get staff profile
// @route   GET /api/staff/profile
// @access  Private (Staff only)
const getStaffProfile = async (req, res) => {
  try {
    const staffMember = await User.findById(req.user.id)
      .populate('school', 'name address affiliationBoard')
      .select('-password');
    
    res.status(200).json({
      success: true,
      data: {
        staffMember
      }
    });
  } catch (error) {
    console.error('Get staff profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get staff profile'
    });
  }
};

// @desc    Update staff profile
// @route   PUT /api/staff/profile
// @access  Private (Staff only)
const updateStaffProfile = async (req, res) => {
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
    if (roleData && roleData.staff) {
      updateData.roleData = { staff: roleData.staff };
    }
    
    const updatedStaff = await User.findByIdAndUpdate(
      req.user.id,
      updateData,
      {
        new: true,
        runValidators: true
      }
    ).populate('school', 'name').select('-password');
    
    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        staffMember: updatedStaff
      }
    });
  } catch (error) {
    console.error('Update staff profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile'
    });
  }
};

// Routes
router.post('/register', protect, restrictTo('admin'), validateStaffRegistration, registerStaff);
router.get('/', protect, restrictTo('admin', 'staff'), getStaffMembers);
router.get('/dashboard', protect, restrictTo('staff'), getStaffDashboard);
router.get('/profile', protect, restrictTo('staff'), getStaffProfile);
router.put('/profile', protect, restrictTo('staff'), updateStaffProfile);
router.get('/:id', protect, restrictTo('admin', 'staff'), getStaffMember);
router.put('/:id', protect, restrictTo('admin'), updateStaffMember);
router.put('/:id/approve', protect, restrictTo('admin'), approveStaffMember);

module.exports = router; 