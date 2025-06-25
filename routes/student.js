const express = require('express');
const router = express.Router();
const User = require('../models/User');
const School = require('../models/School');
const { protect, restrictTo, generateRandomPassword } = require('../utils/auth');
const { sendWelcomeEmail } = require('../utils/email');
const { sendWelcomeSMS } = require('../utils/sms');
const { validateStudentRegistration } = require('../middleware/validation');

// @desc    Register new student
// @route   POST /api/student/register
// @access  Private (Admin, Staff)
const registerStudent = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      roleData,
      parentEmails = [],
      sendCredentialsToParents = false
    } = req.body;

    // Check if student already exists
    const existingStudent = await User.findOne({
      $or: [
        { 'roleData.student.rollNumber': roleData.student.rollNumber },
        { 'roleData.student.registrationNumber': roleData.student.registrationNumber }
      ]
    });

    if (existingStudent) {
      return res.status(400).json({
        success: false,
        message: 'Student with this roll number or registration number already exists'
      });
    }

    // Generate default password if not provided
    const password = req.body.password || generateRandomPassword(8);

    // Create student user
    const student = await User.create({
      name,
      email,
      phone,
      password,
      role: 'student',
      school: req.user.school,
      roleData: {
        student: roleData.student
      }
    });

    // Link parents if provided
    if (parentEmails.length > 0) {
      const parents = await User.find({
        email: { $in: parentEmails },
        role: 'parent',
        school: req.user.school
      });

      if (parents.length > 0) {
        // Update student's parents array
        await User.findByIdAndUpdate(student._id, {
          'roleData.student.parents': parents.map(p => p._id)
        });

        // Update parents' children array
        for (const parent of parents) {
          await User.findByIdAndUpdate(parent._id, {
            $push: { 'roleData.parent.children': student._id }
          });
        }

        // Send credentials to parents if requested
        if (sendCredentialsToParents) {
          for (const parent of parents) {
            await sendWelcomeEmail(parent.email, parent.name, 'Parent');
            await sendWelcomeSMS(parent.phone, parent.name, 'Parent');
          }
        }
      }
    }

    // Send welcome notification to student if email/phone provided
    if (email) {
      await sendWelcomeEmail(email, name, 'Student');
    }
    if (phone) {
      await sendWelcomeSMS(phone, name, 'Student');
    }

    res.status(201).json({
      success: true,
      message: 'Student registered successfully',
      data: {
        student: {
          id: student._id,
          name: student.name,
          email: student.email,
          phone: student.phone,
          rollNumber: student.roleData.student.rollNumber,
          registrationNumber: student.roleData.student.registrationNumber,
          class: student.roleData.student.class,
          status: student.status,
          password: password // Only returned for admin/staff reference
        }
      }
    });
  } catch (error) {
    console.error('Student registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to register student. Please try again.'
    });
  }
};

// @desc    Get all students
// @route   GET /api/student
// @access  Private (Admin, Staff)
const getStudents = async (req, res) => {
  try {
    const { status, class: studentClass, search, page = 1, limit = 10 } = req.query;
    
    // Build filter
    const filter = { 
      school: req.user.school,
      role: 'student'
    };
    
    if (status) {
      filter.status = status;
    }
    
    if (studentClass) {
      filter['roleData.student.class'] = studentClass;
    }
    
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { 'roleData.student.rollNumber': { $regex: search, $options: 'i' } },
        { 'roleData.student.registrationNumber': { $regex: search, $options: 'i' } }
      ];
    }
    
    // Pagination
    const skip = (page - 1) * limit;
    
    // Get students
    const students = await User.find(filter)
      .populate('school', 'name')
      .populate('roleData.student.parents', 'name email phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .select('-password');
    
    // Get total count
    const total = await User.countDocuments(filter);
    
    res.status(200).json({
      success: true,
      data: {
        students,
        pagination: {
          current: parseInt(page),
          total: Math.ceil(total / limit),
          totalStudents: total,
          hasNext: skip + students.length < total,
          hasPrev: page > 1
        }
      }
    });
  } catch (error) {
    console.error('Get students error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get students'
    });
  }
};

// @desc    Get single student
// @route   GET /api/student/:id
// @access  Private (Admin, Staff, Parent, Student - own profile)
const getStudent = async (req, res) => {
  try {
    const student = await User.findOne({
      _id: req.params.id,
      role: 'student',
      school: req.user.school
    })
    .populate('school', 'name')
    .populate('roleData.student.parents', 'name email phone roleData.parent.occupation')
    .select('-password');
    
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }
    
    // Check if user can access this profile
    if (req.user.role === 'student' && req.user._id.toString() !== req.params.id) {
      return res.status(403).json({
        success: false,
        message: 'You can only view your own profile'
      });
    }
    
    if (req.user.role === 'parent') {
      const hasAccess = student.roleData.student.parents.some(
        parent => parent._id.toString() === req.user._id.toString()
      );
      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          message: 'You can only view your child\'s profile'
        });
      }
    }
    
    res.status(200).json({
      success: true,
      data: {
        student
      }
    });
  } catch (error) {
    console.error('Get student error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get student'
    });
  }
};

// @desc    Update student
// @route   PUT /api/student/:id
// @access  Private (Admin, Staff, Student - own profile)
const updateStudent = async (req, res) => {
  try {
    const student = await User.findOne({
      _id: req.params.id,
      role: 'student',
      school: req.user.school
    });
    
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }
    
    // Check if user can update this profile
    if (req.user.role === 'student' && req.user._id.toString() !== req.params.id) {
      return res.status(403).json({
        success: false,
        message: 'You can only update your own profile'
      });
    }
    
    // Update student
    const updatedStudent = await User.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true
      }
    ).populate('school', 'name').populate('roleData.student.parents', 'name email phone').select('-password');
    
    res.status(200).json({
      success: true,
      message: 'Student updated successfully',
      data: {
        student: updatedStudent
      }
    });
  } catch (error) {
    console.error('Update student error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update student'
    });
  }
};

// @desc    Get student dashboard
// @route   GET /api/student/dashboard
// @access  Private (Student only)
const getStudentDashboard = async (req, res) => {
  try {
    const studentId = req.user.id;
    
    // Get student details with parents
    const student = await User.findById(studentId)
      .populate('school', 'name')
      .populate('roleData.student.parents', 'name email phone')
      .select('-password');
    
    // Get student's recent activities (placeholder for future features)
    const recentActivities = [];
    
    res.status(200).json({
      success: true,
      data: {
        student,
        recentActivities
      }
    });
  } catch (error) {
    console.error('Get student dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get dashboard data'
    });
  }
};

// @desc    Get student profile
// @route   GET /api/student/profile
// @access  Private (Student only)
const getStudentProfile = async (req, res) => {
  try {
    const student = await User.findById(req.user.id)
      .populate('school', 'name address affiliationBoard')
      .populate('roleData.student.parents', 'name email phone roleData.parent.occupation')
      .select('-password');
    
    res.status(200).json({
      success: true,
      data: {
        student
      }
    });
  } catch (error) {
    console.error('Get student profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get student profile'
    });
  }
};

// @desc    Update student profile
// @route   PUT /api/student/profile
// @access  Private (Student only)
const updateStudentProfile = async (req, res) => {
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
    if (roleData && roleData.student) {
      // Students can only update certain fields
      const allowedFields = ['address', 'bloodGroup'];
      const filteredStudentData = {};
      allowedFields.forEach(field => {
        if (roleData.student[field]) {
          filteredStudentData[field] = roleData.student[field];
        }
      });
      if (Object.keys(filteredStudentData).length > 0) {
        updateData.roleData = { student: filteredStudentData };
      }
    }
    
    const updatedStudent = await User.findByIdAndUpdate(
      req.user.id,
      updateData,
      {
        new: true,
        runValidators: true
      }
    ).populate('school', 'name').populate('roleData.student.parents', 'name email phone').select('-password');
    
    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        student: updatedStudent
      }
    });
  } catch (error) {
    console.error('Update student profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile'
    });
  }
};

// @desc    Get student statistics
// @route   GET /api/student/stats
// @access  Private (Admin, Staff)
const getStudentStats = async (req, res) => {
  try {
    const { class: studentClass } = req.query;
    
    const filter = { 
      school: req.user.school,
      role: 'student'
    };
    
    if (studentClass) {
      filter['roleData.student.class'] = studentClass;
    }
    
    // Get student counts by class
    const classStats = await User.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$roleData.student.class',
          total: { $sum: 1 },
          male: {
            $sum: { $cond: [{ $eq: ['$roleData.student.gender', 'male'] }, 1, 0] }
          },
          female: {
            $sum: { $cond: [{ $eq: ['$roleData.student.gender', 'female'] }, 1, 0] }
          },
          other: {
            $sum: { $cond: [{ $eq: ['$roleData.student.gender', 'other'] }, 1, 0] }
          }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    
    // Get total students
    const totalStudents = await User.countDocuments(filter);
    
    // Get gender distribution
    const genderStats = await User.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$roleData.student.gender',
          count: { $sum: 1 }
        }
      }
    ]);
    
    res.status(200).json({
      success: true,
      data: {
        totalStudents,
        classStats,
        genderStats
      }
    });
  } catch (error) {
    console.error('Get student stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get student statistics'
    });
  }
};

// Routes
router.post('/register', protect, restrictTo('admin', 'staff'), validateStudentRegistration, registerStudent);
router.get('/', protect, restrictTo('admin', 'staff'), getStudents);
router.get('/stats', protect, restrictTo('admin', 'staff'), getStudentStats);
router.get('/dashboard', protect, restrictTo('student'), getStudentDashboard);
router.get('/profile', protect, restrictTo('student'), getStudentProfile);
router.put('/profile', protect, restrictTo('student'), updateStudentProfile);
router.get('/:id', protect, restrictTo('admin', 'staff', 'parent', 'student'), getStudent);
router.put('/:id', protect, restrictTo('admin', 'staff', 'student'), updateStudent);

module.exports = router; 