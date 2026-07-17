const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  school: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: [true, 'School reference is required']
  },
  title: {
    type: String,
    required: [true, 'Notification title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  content: {
    type: String,
    required: [true, 'Notification content is required'],
    trim: true,
    maxlength: [2000, 'Content cannot exceed 2000 characters']
  },
  type: {
    type: String,
    enum: ['announcement', 'reminder', 'alert', 'event', 'academic', 'fee', 'attendance'],
    required: [true, 'Notification type is required']
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  targetAudience: {
    type: [String],
    enum: ['all', 'admin', 'staff', 'student', 'parent'],
    required: [true, 'Target audience is required']
  },
  targetClasses: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class'
  }],
  targetUsers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  scheduledFor: {
    type: Date
  },
  expiresAt: {
    type: Date
  },
  isPublished: {
    type: Boolean,
    default: false
  },
  publishedAt: {
    type: Date
  },
  publishedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Published by reference is required']
  },
  attachments: [{
    filename: {
      type: String,
      required: [true, 'Filename is required']
    },
    originalName: {
      type: String,
      required: [true, 'Original filename is required']
    },
    mimeType: {
      type: String,
      required: [true, 'MIME type is required']
    },
    size: {
      type: Number,
      required: [true, 'File size is required']
    },
    url: {
      type: String,
      required: [true, 'File URL is required']
    }
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  readCount: {
    type: Number,
    default: 0
  },
  totalRecipients: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// User Notification Schema (for tracking read status)
const userNotificationSchema = new mongoose.Schema({
  school: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: [true, 'School reference is required']
  },
  notification: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Notification',
    required: [true, 'Notification reference is required']
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User reference is required']
  },
  isRead: {
    type: Boolean,
    default: false
  },
  readAt: {
    type: Date
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: {
    type: Date
  }
}, {
  timestamps: true
});

// Indexes for better query performance
notificationSchema.index({ school: 1, type: 1, isPublished: 1 });
notificationSchema.index({ school: 1, targetAudience: 1 });
notificationSchema.index({ school: 1, scheduledFor: 1 });
notificationSchema.index({ school: 1, expiresAt: 1 });
notificationSchema.index({ school: 1, priority: 1 });

userNotificationSchema.index({ school: 1, user: 1, isRead: 1 });
userNotificationSchema.index({ school: 1, notification: 1, user: 1 });
userNotificationSchema.index({ school: 1, user: 1, isDeleted: 1 });

// Compound unique index to prevent duplicate user notifications
userNotificationSchema.index({ notification: 1, user: 1 }, { unique: true });

// Pre-save middleware for notification
notificationSchema.pre('save', function(next) {
  if (this.isPublished && !this.publishedAt) {
    this.publishedAt = new Date();
  }
  next();
});

// Method to publish notification
notificationSchema.methods.publish = function() {
  this.isPublished = true;
  this.publishedAt = new Date();
  return this;
};

// Method to unpublish notification
notificationSchema.methods.unpublish = function() {
  this.isPublished = false;
  this.publishedAt = null;
  return this;
};

// Method to check if notification is expired
notificationSchema.methods.isExpired = function() {
  if (!this.expiresAt) return false;
  return new Date() > this.expiresAt;
};

// Method to check if notification is scheduled
notificationSchema.methods.isScheduled = function() {
  if (!this.scheduledFor) return false;
  return new Date() < this.scheduledFor;
};

// Create models
const Notification = mongoose.model('Notification', notificationSchema);
const UserNotification = mongoose.model('UserNotification', userNotificationSchema);

module.exports = {
  Notification,
  UserNotification
}; 