const express = require('express');
const router = express.Router();
const School = require('../models/School');
const User = require('../models/User');
const { protect, restrictTo } = require('../utils/auth');
const { sendOTPEmail, sendWelcomeEmail } = require('../utils/email');
const { sendOTPSMS, sendWelcomeSMS } = require('../utils/sms');
const { validateSchoolRegistration } = require('../middleware/validation');

// @desc    Register new school
// @route   POST /api/school/register
// @access  Public
const registerSchool = async (req, res) => {
  try {
    const {
      name,
      address,
      affiliationBoard,
      contactInfo,
      representative
    } = req.body;

    // Check if school already exists
    const existingSchool = await School.findOne({
      $or: [
        { 'contactInfo.email': contactInfo.email },
        { 'contactInfo.phone': contactInfo.phone }
      ]
    });

    if (existingSchool) {
      return res.status(400).json({
        success: false,
        message: 'School with this email or phone number already exists'
      });
    }

    // Create school
    const school = await School.create({
      name,
      address,
      affiliationBoard,
      contactInfo,
      representative
    });

    // Generate OTP for email verification
    const emailOTP = school.generateOTP('email');
    await school.save();

    // Send OTP email
    const emailSent = await sendOTPEmail(contactInfo.email, emailOTP, representative.name);
    
    if (!emailSent) {
      return res.status(500).json({
        success: false,
        message: 'School registered but failed to send verification email. Please contact support.'
      });
    }

    res.status(201).json({
      success: true,
      message: 'School registered successfully. Please check your email for verification.',
      data: {
        school: {
          id: school._id,
          name: school.name,
          email: school.contactInfo.email,
          status: school.status
        }
      }
    });
  } catch (error) {
    console.error('School registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to register school. Please try again.'
    });
  }
};

// @desc    Send OTP for school verification
// @route   POST /api/school/send-otp
// @access  Public
const sendSchoolOTP = async (req, res) => {
  try {
    const { email, phone, type = 'email' } = req.body;

    let school;
    if (type === 'email') {
      school = await School.findOne({ 'contactInfo.email': email.toLowerCase() });
    } else {
      school = await School.findOne({ 'contactInfo.phone': phone });
    }

    if (!school) {
      return res.status(404).json({
        success: false,
        message: 'School not found'
      });
    }

    // Generate OTP
    const otp = school.generateOTP(type);
    await school.save();

    // Send OTP
    let sent = false;
    if (type === 'email') {
      sent = await sendOTPEmail(email, otp, school.representative.name);
    } else {
      sent = await sendOTPSMS(phone, otp, school.representative.name);
    }

    if (!sent) {
      return res.status(500).json({
        success: false,
        message: 'Failed to send OTP. Please try again.'
      });
    }

    res.status(200).json({
      success: true,
      message: `OTP sent to school ${type}`,
      type: type
    });
  } catch (error) {
    console.error('Send school OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send OTP. Please try again.'
    });
  }
};

// @desc    Verify school OTP
// @route   POST /api/school/verify-otp
// @access  Public
const verifySchoolOTP = async (req, res) => {
  try {
    const { email, phone, otp, type = 'email' } = req.body;

    let school;
    if (type === 'email') {
      school = await School.findOne({ 'contactInfo.email': email.toLowerCase() });
    } else {
      school = await School.findOne({ 'contactInfo.phone': phone });
    }

    if (!school) {
      return res.status(404).json({
        success: false,
        message: 'School not found'
      });
    }

    // Verify OTP
    const isValid = school.verifyOTP(otp, type);
    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP'
      });
    }

    await school.save();

    res.status(200).json({
      success: true,
      message: `School ${type} verified successfully`,
      isFullyVerified: school.isFullyVerified(),
      schoolId: school._id
    });
  } catch (error) {
    console.error('Verify school OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'OTP verification failed. Please try again.'
    });
  }
};

// @desc    Create school admin
// @route   POST /api/school/:schoolId/admin
// @access  Public (after school verification)
const createSchoolAdmin = async (req, res) => {
  try {
    const { schoolId } = req.params;
    const { name, email, phone, password } = req.body;

    // Check if school exists and is verified
    const school = await School.findById(schoolId);
    if (!school) {
      return res.status(404).json({
        success: false,
        message: 'School not found'
      });
    }

    if (!school.isFullyVerified()) {
      return res.status(400).json({
        success: false,
        message: 'School must be fully verified before creating admin'
      });
    }

    // Check if admin already exists for this school
    const existingAdmin = await User.findOne({
      school: schoolId,
      role: 'admin'
    });

    if (existingAdmin) {
      return res.status(400).json({
        success: false,
        message: 'Admin already exists for this school'
      });
    }

    // Check if user with this email/phone already exists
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

    // Create admin user
    const admin = await User.create({
      name,
      email,
      phone,
      password,
      role: 'admin',
      school: schoolId,
      status: 'active',
      isEmailVerified: true,
      isPhoneVerified: true,
      admin: {
        permissions: [
          'manage_users', 'manage_staff', 'manage_students', 'manage_parents',
          'manage_school_settings', 'view_reports', 'manage_academics',
          'manage_finance', 'manage_attendance', 'manage_exams'
        ],
        isSuperAdmin: true
      }
    });

    // Send welcome notifications
    await sendWelcomeEmail(email, name, 'Admin');
    await sendWelcomeSMS(phone, name, 'Admin');

    res.status(201).json({
      success: true,
      message: 'School admin created successfully',
      data: {
        admin: {
          id: admin._id,
          name: admin.name,
          email: admin.email,
          role: admin.role
        }
      }
    });
  } catch (error) {
    console.error('Create school admin error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create school admin. Please try again.'
    });
  }
};

// @desc    Get school details
// @route   GET /api/school/:id
// @access  Private (Admin only)
const getSchool = async (req, res) => {
  try {
    const school = await School.findById(req.params.id);

    if (!school) {
      return res.status(404).json({
        success: false,
        message: 'School not found'
      });
    }

    res.status(200).json({
      success: true,
      data: {
        school
      }
    });
  } catch (error) {
    console.error('Get school error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get school details'
    });
  }
};

// @desc    Update school details
// @route   PUT /api/school/:id
// @access  Private (Admin only)
const updateSchool = async (req, res) => {
  try {
    const school = await School.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true
      }
    );

    if (!school) {
      return res.status(404).json({
        success: false,
        message: 'School not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'School updated successfully',
      data: {
        school
      }
    });
  } catch (error) {
    console.error('Update school error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update school'
    });
  }
};

// @desc    Get school statistics
// @route   GET /api/school/:id/stats
// @access  Private (Admin only)
const getSchoolStats = async (req, res) => {
  try {
    const schoolId = req.params.id;

    // Get user counts by role
    const stats = await User.aggregate([
      { $match: { school: require('mongoose').Types.ObjectId(schoolId) } },
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 },
          active: {
            $sum: {
              $cond: [{ $eq: ['$status', 'active'] }, 1, 0]
            }
          },
          pending: {
            $sum: {
              $cond: [{ $eq: ['$status', 'pending'] }, 1, 0]
            }
          }
        }
      }
    ]);

    // Format stats
    const formattedStats = {
      total: 0,
      active: 0,
      pending: 0,
      byRole: {}
    };

    stats.forEach(stat => {
      formattedStats.total += stat.count;
      formattedStats.active += stat.active;
      formattedStats.pending += stat.pending;
      formattedStats.byRole[stat._id] = {
        total: stat.count,
        active: stat.active,
        pending: stat.pending
      };
    });

    res.status(200).json({
      success: true,
      data: {
        stats: formattedStats
      }
    });
  } catch (error) {
    console.error('Get school stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get school statistics'
    });
  }
};

// Routes
router.post('/register', validateSchoolRegistration, registerSchool);
router.post('/send-otp', sendSchoolOTP);
router.post('/verify-otp', verifySchoolOTP);
router.post('/:schoolId/admin', createSchoolAdmin);
router.get('/:id', protect, restrictTo('admin'), getSchool);
router.put('/:id', protect, restrictTo('admin'), updateSchool);
router.get('/:id/stats', protect, restrictTo('admin'), getSchoolStats);

module.exports = router; 