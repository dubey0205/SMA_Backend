const express = require('express');
const router = express.Router();
const User = require('../models/User');
const School = require('../models/School');
const { protect, restrictTo, hasPermission } = require('../utils/auth');

// @desc    Get admin dashboard
// @route   GET /api/admin/dashboard
// @access  Private (Admin only)
const getDashboard = async (req, res) => {
  try {
    const schoolId = req.user.school;
    
    // Get school details
    const school = await School.findById(schoolId);
    
    // Get user counts by role
    const userStats = await User.aggregate([
      { $match: { school: require('mongoose').Types.ObjectId(schoolId) } },
      {
        $group: {
          _id: '$role',
          total: { $sum: 1 },
          active: {
            $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] }
          },
          pending: {
            $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
          }
        }
      }
    ]);
    
    // Get recent activities (recently created users)
    const recentUsers = await User.find({ school: schoolId })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('name role status createdAt')
      .populate('school', 'name');
    
    // Get pending approvals count
    const pendingCount = await User.countDocuments({
      school: schoolId,
      status: 'pending'
    });
    
    // Format user stats
    const formattedStats = {
      total: 0,
      active: 0,
      pending: 0,
      byRole: {}
    };
    
    userStats.forEach(stat => {
      formattedStats.total += stat.total;
      formattedStats.active += stat.active;
      formattedStats.pending += stat.pending;
      formattedStats.byRole[stat._id] = {
        total: stat.total,
        active: stat.active,
        pending: stat.pending
      };
    });
    
    res.status(200).json({
      success: true,
      data: {
        school: {
          id: school._id,
          name: school.name,
          status: school.status,
          affiliationBoard: school.affiliationBoard
        },
        stats: formattedStats,
        recentUsers,
        pendingCount
      }
    });
  } catch (error) {
    console.error('Get admin dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get dashboard data'
    });
  }
};

// @desc    Get admin profile
// @route   GET /api/admin/profile
// @access  Private (Admin only)
const getAdminProfile = async (req, res) => {
  try {
    const admin = await User.findById(req.user.id)
      .populate('school', 'name address affiliationBoard')
      .select('-password');
    
    res.status(200).json({
      success: true,
      data: {
        admin
      }
    });
  } catch (error) {
    console.error('Get admin profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get admin profile'
    });
  }
};

// @desc    Update admin profile
// @route   PUT /api/admin/profile
// @access  Private (Admin only)
const updateAdminProfile = async (req, res) => {
  try {
    const { name, email, phone } = req.body;
    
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
    
    const updatedAdmin = await User.findByIdAndUpdate(
      req.user.id,
      { name, email, phone },
      {
        new: true,
        runValidators: true
      }
    ).populate('school', 'name').select('-password');
    
    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        admin: updatedAdmin
      }
    });
  } catch (error) {
    console.error('Update admin profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile'
    });
  }
};

// @desc    Get system settings
// @route   GET /api/admin/settings
// @access  Private (Admin only)
const getSystemSettings = async (req, res) => {
  try {
    const school = await School.findById(req.user.school);
    
    res.status(200).json({
      success: true,
      data: {
        settings: school.settings,
        academicYear: school.academicYear
      }
    });
  } catch (error) {
    console.error('Get system settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get system settings'
    });
  }
};

// @desc    Update system settings
// @route   PUT /api/admin/settings
// @access  Private (Admin only)
const updateSystemSettings = async (req, res) => {
  try {
    const { settings, academicYear } = req.body;
    
    const school = await School.findByIdAndUpdate(
      req.user.school,
      { settings, academicYear },
      {
        new: true,
        runValidators: true
      }
    );
    
    res.status(200).json({
      success: true,
      message: 'System settings updated successfully',
      data: {
        settings: school.settings,
        academicYear: school.academicYear
      }
    });
  } catch (error) {
    console.error('Update system settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update system settings'
    });
  }
};

// @desc    Get admin permissions
// @route   GET /api/admin/permissions
// @access  Private (Admin only)
const getAdminPermissions = async (req, res) => {
  try {
    const admin = await User.findById(req.user.id).select('admin');
    
    res.status(200).json({
      success: true,
      data: {
        permissions: admin.admin.permissions,
        isSuperAdmin: admin.admin.isSuperAdmin
      }
    });
  } catch (error) {
    console.error('Get admin permissions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get permissions'
    });
  }
};

// @desc    Update admin permissions
// @route   PUT /api/admin/permissions
// @access  Private (Super Admin only)
const updateAdminPermissions = async (req, res) => {
  try {
    const { adminId, permissions } = req.body;
    
    // Check if current user is super admin
    if (!req.user.admin.isSuperAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only super admin can update permissions'
      });
    }
    
    const admin = await User.findByIdAndUpdate(
      adminId,
      { 'admin.permissions': permissions },
      {
        new: true,
        runValidators: true
      }
    ).select('-password');
    
    if (!admin) {
      return res.status(404).json({
        success: false,
        message: 'Admin not found'
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Admin permissions updated successfully',
      data: {
        admin: {
          id: admin._id,
          name: admin.name,
          permissions: admin.admin.permissions
        }
      }
    });
  } catch (error) {
    console.error('Update admin permissions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update permissions'
    });
  }
};

// Routes
router.get('/dashboard', protect, restrictTo('admin'), getDashboard);
router.get('/profile', protect, restrictTo('admin'), getAdminProfile);
router.put('/profile', protect, restrictTo('admin'), updateAdminProfile);
router.get('/settings', protect, restrictTo('admin'), getSystemSettings);
router.put('/settings', protect, restrictTo('admin'), updateSystemSettings);
router.get('/permissions', protect, restrictTo('admin'), getAdminPermissions);
router.put('/permissions', protect, restrictTo('admin'), updateAdminPermissions);

module.exports = router; 