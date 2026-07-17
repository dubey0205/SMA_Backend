const express = require('express');
const router = express.Router();
const { body, param, query } = require('express-validator');
const { validateRequest } = require('../middleware/validation');
const { authenticate, authorize } = require('../utils/auth');
const { Notification, UserNotification } = require('../models/Notification');
const Class = require('../models/Class');
const User = require('../models/User');

// Get all notifications for a school
router.get('/',
  authenticate,
  authorize(['admin', 'staff']),
  [
    query('type').optional().isIn(['announcement', 'reminder', 'alert', 'event', 'academic', 'fee', 'attendance']),
    query('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
    query('targetAudience').optional().isIn(['all', 'admin', 'staff', 'student', 'parent']),
    query('isPublished').optional().isBoolean(),
    query('isActive').optional().isBoolean(),
    validateRequest
  ],
  async (req, res) => {
    try {
      const { type, priority, targetAudience, isPublished, isActive } = req.query;
      const schoolId = req.user.school;

      let query = { school: schoolId };
      
      if (type) query.type = type;
      if (priority) query.priority = priority;
      if (targetAudience) query.targetAudience = targetAudience;
      if (isPublished !== undefined) query.isPublished = isPublished;
      if (isActive !== undefined) query.isActive = isActive;

      const notifications = await Notification.find(query)
        .populate('publishedBy', 'name email')
        .populate('targetClasses', 'name section')
        .populate('targetUsers', 'name email')
        .sort({ createdAt: -1 });

      res.json({
        success: true,
        data: notifications,
        count: notifications.length
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching notifications',
        error: error.message
      });
    }
  }
);

// Get user notifications
router.get('/user',
  authenticate,
  [
    query('unreadOnly').optional().isBoolean(),
    query('type').optional().isIn(['announcement', 'reminder', 'alert', 'event', 'academic', 'fee', 'attendance']),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    validateRequest
  ],
  async (req, res) => {
    try {
      const { unreadOnly, type, page = 1, limit = 20 } = req.query;
      const schoolId = req.user.school;
      const userId = req.user.id;
      const userRole = req.user.role;

      const options = {
        unreadOnly: unreadOnly === 'true',
        type,
        page: parseInt(page),
        limit: parseInt(limit)
      };

      const notifications = await Notification.getUserNotifications(schoolId, userId, userRole, options);

      res.json({
        success: true,
        data: notifications,
        page: parseInt(page),
        limit: parseInt(limit)
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching user notifications',
        error: error.message
      });
    }
  }
);

// Get a specific notification
router.get('/:id',
  authenticate,
  [
    param('id').isMongoId().withMessage('Invalid notification ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const notificationId = req.params.id;
      const schoolId = req.user.school;

      const notification = await Notification.findOne({ _id: notificationId, school: schoolId })
        .populate('publishedBy', 'name email')
        .populate('targetClasses', 'name section')
        .populate('targetUsers', 'name email');

      if (!notification) {
        return res.status(404).json({
          success: false,
          message: 'Notification not found'
        });
      }

      // Check if user has access to this notification
      if (!notification.targetAudience.includes('all') && 
          !notification.targetAudience.includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied'
        });
      }

      res.json({
        success: true,
        data: notification
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching notification',
        error: error.message
      });
    }
  }
);

// Create a new notification
router.post('/',
  authenticate,
  authorize(['admin', 'staff']),
  [
    body('title').isString().trim().isLength({ min: 1, max: 200 }).withMessage('Title is required and must be 1-200 characters'),
    body('content').isString().trim().isLength({ min: 1, max: 2000 }).withMessage('Content is required and must be 1-2000 characters'),
    body('type').isIn(['announcement', 'reminder', 'alert', 'event', 'academic', 'fee', 'attendance']).withMessage('Invalid notification type'),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
    body('targetAudience').isArray({ min: 1 }).withMessage('At least one target audience is required'),
    body('targetAudience.*').isIn(['all', 'admin', 'staff', 'student', 'parent']).withMessage('Invalid target audience'),
    body('targetClasses').optional().isArray().withMessage('Target classes must be an array'),
    body('targetClasses.*').isMongoId().withMessage('Invalid class ID'),
    body('targetUsers').optional().isArray().withMessage('Target users must be an array'),
    body('targetUsers.*').isMongoId().withMessage('Invalid user ID'),
    body('scheduledFor').optional().isISO8601().withMessage('Valid scheduled date is required'),
    body('expiresAt').optional().isISO8601().withMessage('Valid expiry date is required'),
    body('attachments').optional().isArray().withMessage('Attachments must be an array'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const schoolId = req.user.school;
      const {
        title,
        content,
        type,
        priority = 'medium',
        targetAudience,
        targetClasses = [],
        targetUsers = [],
        scheduledFor,
        expiresAt,
        attachments = []
      } = req.body;

      // Verify target classes exist
      if (targetClasses.length > 0) {
        const classes = await Class.find({
          _id: { $in: targetClasses },
          school: schoolId
        });

        if (classes.length !== targetClasses.length) {
          return res.status(400).json({
            success: false,
            message: 'Some target classes not found'
          });
        }
      }

      // Verify target users exist
      if (targetUsers.length > 0) {
        const users = await User.find({
          _id: { $in: targetUsers },
          school: schoolId,
          isActive: true
        });

        if (users.length !== targetUsers.length) {
          return res.status(400).json({
            success: false,
            message: 'Some target users not found'
          });
        }
      }

      const newNotification = new Notification({
        school: schoolId,
        title,
        content,
        type,
        priority,
        targetAudience,
        targetClasses,
        targetUsers,
        scheduledFor: scheduledFor ? new Date(scheduledFor) : null,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        attachments,
        publishedBy: req.user.id
      });

      await newNotification.save();

      const populatedNotification = await Notification.findById(newNotification._id)
        .populate('publishedBy', 'name email')
        .populate('targetClasses', 'name section')
        .populate('targetUsers', 'name email');

      res.status(201).json({
        success: true,
        message: 'Notification created successfully',
        data: populatedNotification
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error creating notification',
        error: error.message
      });
    }
  }
);

// Update notification
router.put('/:id',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('id').isMongoId().withMessage('Invalid notification ID'),
    body('title').optional().isString().trim().isLength({ min: 1, max: 200 }).withMessage('Title must be 1-200 characters'),
    body('content').optional().isString().trim().isLength({ min: 1, max: 2000 }).withMessage('Content must be 1-2000 characters'),
    body('type').optional().isIn(['announcement', 'reminder', 'alert', 'event', 'academic', 'fee', 'attendance']).withMessage('Invalid notification type'),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
    body('targetAudience').optional().isArray({ min: 1 }).withMessage('At least one target audience is required'),
    body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const notificationId = req.params.id;
      const schoolId = req.user.school;
      const updateData = req.body;

      const notification = await Notification.findOne({ _id: notificationId, school: schoolId });

      if (!notification) {
        return res.status(404).json({
          success: false,
          message: 'Notification not found'
        });
      }

      const updatedNotification = await Notification.findByIdAndUpdate(
        notificationId,
        updateData,
        { new: true, runValidators: true }
      ).populate('publishedBy', 'name email')
       .populate('targetClasses', 'name section')
       .populate('targetUsers', 'name email');

      res.json({
        success: true,
        message: 'Notification updated successfully',
        data: updatedNotification
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error updating notification',
        error: error.message
      });
    }
  }
);

// Publish notification
router.patch('/:id/publish',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('id').isMongoId().withMessage('Invalid notification ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const notificationId = req.params.id;
      const schoolId = req.user.school;

      const notification = await Notification.findOne({ _id: notificationId, school: schoolId });

      if (!notification) {
        return res.status(404).json({
          success: false,
          message: 'Notification not found'
        });
      }

      notification.publish();
      await notification.save();

      res.json({
        success: true,
        message: 'Notification published successfully',
        data: notification
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error publishing notification',
        error: error.message
      });
    }
  }
);

// Unpublish notification
router.patch('/:id/unpublish',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('id').isMongoId().withMessage('Invalid notification ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const notificationId = req.params.id;
      const schoolId = req.user.school;

      const notification = await Notification.findOne({ _id: notificationId, school: schoolId });

      if (!notification) {
        return res.status(404).json({
          success: false,
          message: 'Notification not found'
        });
      }

      notification.unpublish();
      await notification.save();

      res.json({
        success: true,
        message: 'Notification unpublished successfully',
        data: notification
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error unpublishing notification',
        error: error.message
      });
    }
  }
);

// Delete notification
router.delete('/:id',
  authenticate,
  authorize(['admin', 'staff']),
  [
    param('id').isMongoId().withMessage('Invalid notification ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const notificationId = req.params.id;
      const schoolId = req.user.school;

      const notification = await Notification.findOne({ _id: notificationId, school: schoolId });

      if (!notification) {
        return res.status(404).json({
          success: false,
          message: 'Notification not found'
        });
      }

      // Delete associated user notifications
      await UserNotification.deleteMany({ notification: notificationId });

      await Notification.findByIdAndDelete(notificationId);

      res.json({
        success: true,
        message: 'Notification deleted successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error deleting notification',
        error: error.message
      });
    }
  }
);

// Mark notification as read
router.patch('/:id/read',
  authenticate,
  [
    param('id').isMongoId().withMessage('Invalid notification ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const notificationId = req.params.id;
      const schoolId = req.user.school;
      const userId = req.user.id;

      const userNotification = await UserNotification.findOne({
        school: schoolId,
        notification: notificationId,
        user: userId
      });

      if (!userNotification) {
        return res.status(404).json({
          success: false,
          message: 'User notification not found'
        });
      }

      userNotification.markAsRead();
      await userNotification.save();

      res.json({
        success: true,
        message: 'Notification marked as read',
        data: userNotification
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error marking notification as read',
        error: error.message
      });
    }
  }
);

// Mark notification as unread
router.patch('/:id/unread',
  authenticate,
  [
    param('id').isMongoId().withMessage('Invalid notification ID'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const notificationId = req.params.id;
      const schoolId = req.user.school;
      const userId = req.user.id;

      const userNotification = await UserNotification.findOne({
        school: schoolId,
        notification: notificationId,
        user: userId
      });

      if (!userNotification) {
        return res.status(404).json({
          success: false,
          message: 'User notification not found'
        });
      }

      userNotification.markAsUnread();
      await userNotification.save();

      res.json({
        success: true,
        message: 'Notification marked as unread',
        data: userNotification
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error marking notification as unread',
        error: error.message
      });
    }
  }
);

// Mark all notifications as read
router.patch('/read-all',
  authenticate,
  async (req, res) => {
    try {
      const schoolId = req.user.school;
      const userId = req.user.id;

      const result = await UserNotification.markAllAsRead(schoolId, userId);

      res.json({
        success: true,
        message: 'All notifications marked as read',
        modifiedCount: result.modifiedCount
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error marking all notifications as read',
        error: error.message
      });
    }
  }
);

// Get unread count
router.get('/unread/count',
  authenticate,
  async (req, res) => {
    try {
      const schoolId = req.user.school;
      const userId = req.user.id;

      const count = await UserNotification.getUnreadCount(schoolId, userId);

      res.json({
        success: true,
        data: { unreadCount: count }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching unread count',
        error: error.message
      });
    }
  }
);

// Get notification statistics
router.get('/stats',
  authenticate,
  authorize(['admin', 'staff']),
  [
    query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
    query('endDate').optional().isISO8601().withMessage('Valid end date is required'),
    validateRequest
  ],
  async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      const schoolId = req.user.school;

      const stats = await Notification.getNotificationStats(schoolId, startDate ? new Date(startDate) : null, endDate ? new Date(endDate) : null);

      res.json({
        success: true,
        data: stats[0] || {
          totalNotifications: 0,
          publishedNotifications: 0,
          draftNotifications: 0,
          urgentNotifications: 0,
          highPriorityNotifications: 0
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Error fetching notification statistics',
        error: error.message
      });
    }
  }
);

module.exports = router; 