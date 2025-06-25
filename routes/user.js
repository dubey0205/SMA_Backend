const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect, restrictTo, hasPermission } = require('../utils/auth');
const { validateUserUpdate } = require('../middleware/validation');

// @desc    Get all users (with filtering)
// @route   GET /api/user
// @access  Private (Admin, Staff)
const getUsers = async (req, res) => {
  try {
    const { role, status, search, page = 1, limit = 10 } = req.query;
    
    // Build filter
    const filter = { school: req.user.school };
    
    if (role) {
      filter.role = role;
    }
    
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
    
    // Get users
    const users = await User.find(filter)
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
        users,
        pagination: {
          current: parseInt(page),
          total: Math.ceil(total / limit),
          totalUsers: total,
          hasNext: skip + users.length < total,
          hasPrev: page > 1
        }
      }
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get users'
    });
  }
};

// @desc    Get single user
// @route   GET /api/user/:id
// @access  Private (Admin, Staff, Parent, Student - own profile)
const getUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .populate('school', 'name')
      .select('-password');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
    
    // Check if user can access this profile
    if (req.user.role !== 'admin' && req.user.role !== 'staff') {
      if (req.user._id.toString() !== req.params.id) {
        return res.status(403).json({
          success: false,
          message: 'You can only view your own profile'
        });
      }
    }
    
    res.status(200).json({
      success: true,
      data: {
        user
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user'
    });
  }
};

// @desc    Update user
// @route   PUT /api/user/:id
// @access  Private (Admin, Staff, Parent, Student - own profile)
const updateUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
    
    // Check if user can update this profile
    if (req.user.role !== 'admin' && req.user.role !== 'staff') {
      if (req.user._id.toString() !== req.params.id) {
        return res.status(403).json({
          success: false,
          message: 'You can only update your own profile'
        });
      }
    }
    
    // Update user
    const updatedUser = await User.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true
      }
    ).populate('school', 'name').select('-password');
    
    res.status(200).json({
      success: true,
      message: 'User updated successfully',
      data: {
        user: updatedUser
      }
    });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update user'
    });
  }
};

// @desc    Delete user
// @route   DELETE /api/user/:id
// @access  Private (Admin only)
const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
    
    // Check if user is admin
    if (user.role === 'admin') {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete admin user'
      });
    }
    
    await User.findByIdAndDelete(req.params.id);
    
    res.status(200).json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete user'
    });
  }
};

// @desc    Approve/Reject user
// @route   PUT /api/user/:id/approve
// @access  Private (Admin, Staff)
const approveUser = async (req, res) => {
  try {
    const { status, reason } = req.body;
    
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be either approved or rejected'
      });
    }
    
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
    
    // Check if user can approve this user
    if (req.user.role === 'staff') {
      // Staff can only approve parents and students
      if (!['parent', 'student'].includes(user.role)) {
        return res.status(403).json({
          success: false,
          message: 'You can only approve parents and students'
        });
      }
    }
    
    user.status = status;
    if (reason) {
      user.approvalReason = reason;
    }
    
    await user.save();
    
    // Send notification
    const { sendApprovalNotification } = require('../utils/email');
    const { sendApprovalSMS } = require('../utils/sms');
    
    await sendApprovalNotification(user.email, user.name, status, user.role);
    await sendApprovalSMS(user.phone, user.name, status, user.role);
    
    res.status(200).json({
      success: true,
      message: `User ${status} successfully`,
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          status: user.status
        }
      }
    });
  } catch (error) {
    console.error('Approve user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to approve user'
    });
  }
};

// @desc    Get pending approvals
// @route   GET /api/user/pending
// @access  Private (Admin, Staff)
const getPendingApprovals = async (req, res) => {
  try {
    const filter = {
      school: req.user.school,
      status: 'pending'
    };
    
    // Staff can only see parents and students
    if (req.user.role === 'staff') {
      filter.role = { $in: ['parent', 'student'] };
    }
    
    const pendingUsers = await User.find(filter)
      .populate('school', 'name')
      .sort({ createdAt: -1 })
      .select('-password');
    
    res.status(200).json({
      success: true,
      data: {
        users: pendingUsers,
        count: pendingUsers.length
      }
    });
  } catch (error) {
    console.error('Get pending approvals error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get pending approvals'
    });
  }
};

// @desc    Bulk approve users
// @route   PUT /api/user/bulk-approve
// @access  Private (Admin, Staff)
const bulkApproveUsers = async (req, res) => {
  try {
    const { userIds, status, reason } = req.body;
    
    if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'User IDs array is required'
      });
    }
    
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be either approved or rejected'
      });
    }
    
    // Get users
    const users = await User.find({
      _id: { $in: userIds },
      school: req.user.school,
      status: 'pending'
    });
    
    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No pending users found'
      });
    }
    
    // Check permissions
    if (req.user.role === 'staff') {
      const unauthorizedUsers = users.filter(user => 
        !['parent', 'student'].includes(user.role)
      );
      
      if (unauthorizedUsers.length > 0) {
        return res.status(403).json({
          success: false,
          message: 'You can only approve parents and students'
        });
      }
    }
    
    // Update users
    const updatePromises = users.map(user => {
      user.status = status;
      if (reason) {
        user.approvalReason = reason;
      }
      return user.save();
    });
    
    await Promise.all(updatePromises);
    
    // Send notifications
    const { sendApprovalNotification } = require('../utils/email');
    const { sendApprovalSMS } = require('../utils/sms');
    
    const notificationPromises = users.map(user => 
      Promise.all([
        sendApprovalNotification(user.email, user.name, status, user.role),
        sendApprovalSMS(user.phone, user.name, status, user.role)
      ])
    );
    
    await Promise.all(notificationPromises);
    
    res.status(200).json({
      success: true,
      message: `${users.length} users ${status} successfully`,
      data: {
        count: users.length,
        status
      }
    });
  } catch (error) {
    console.error('Bulk approve users error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to approve users'
    });
  }
};

// @desc    Get user statistics
// @route   GET /api/user/stats
// @access  Private (Admin, Staff)
const getUserStats = async (req, res) => {
  try {
    const { role } = req.query;
    
    const filter = { school: req.user.school };
    if (role) {
      filter.role = role;
    }
    
    // Staff can only see parent and student stats
    if (req.user.role === 'staff') {
      filter.role = { $in: ['parent', 'student'] };
    }
    
    const stats = await User.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);
    
    // Format stats
    const formattedStats = {
      total: 0,
      active: 0,
      pending: 0,
      suspended: 0,
      inactive: 0
    };
    
    stats.forEach(stat => {
      formattedStats.total += stat.count;
      formattedStats[stat._id] = stat.count;
    });
    
    res.status(200).json({
      success: true,
      data: {
        stats: formattedStats
      }
    });
  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user statistics'
    });
  }
};

// Routes
router.get('/', protect, restrictTo('admin', 'staff'), getUsers);
router.get('/pending', protect, restrictTo('admin', 'staff'), getPendingApprovals);
router.get('/stats', protect, restrictTo('admin', 'staff'), getUserStats);
router.get('/:id', protect, getUser);
router.put('/:id', protect, validateUserUpdate, updateUser);
router.put('/:id/approve', protect, restrictTo('admin', 'staff'), approveUser);
router.put('/bulk-approve', protect, restrictTo('admin', 'staff'), bulkApproveUsers);
router.delete('/:id', protect, restrictTo('admin'), deleteUser);

module.exports = router; 