const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  school: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: [true, 'School reference is required']
  },
  class: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class',
    required: [true, 'Class reference is required']
  },
  date: {
    type: Date,
    required: [true, 'Date is required'],
    default: Date.now
  },
  records: [{
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required']
    },
    status: {
      type: String,
      enum: ['present', 'absent', 'late', 'half-day', 'leave'],
      required: [true, 'Attendance status is required']
    },
    checkInTime: {
      type: Date
    },
    checkOutTime: {
      type: Date
    },
    remarks: {
      type: String,
      trim: true,
      maxlength: [200, 'Remarks cannot exceed 200 characters']
    },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Marked by reference is required']
    },
    markedAt: {
      type: Date,
      default: Date.now
    }
  }],
  totalStudents: {
    type: Number,
    required: [true, 'Total students count is required']
  },
  presentCount: {
    type: Number,
    default: 0
  },
  absentCount: {
    type: Number,
    default: 0
  },
  lateCount: {
    type: Number,
    default: 0
  },
  halfDayCount: {
    type: Number,
    default: 0
  },
  leaveCount: {
    type: Number,
    default: 0
  },
  attendancePercentage: {
    type: Number,
    min: [0, 'Attendance percentage cannot be negative'],
    max: [100, 'Attendance percentage cannot exceed 100']
  },
  isLocked: {
    type: Boolean,
    default: false
  },
  lockedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  lockedAt: {
    type: Date
  }
}, {
  timestamps: true
});

// Indexes for better query performance
attendanceSchema.index({ school: 1, class: 1, date: 1 });
attendanceSchema.index({ school: 1, date: 1 });
attendanceSchema.index({ 'records.student': 1, date: 1 });
attendanceSchema.index({ 'records.markedBy': 1 });

// Compound unique index to prevent duplicate attendance records
attendanceSchema.index({ school: 1, class: 1, date: 1 }, { unique: true });

// Pre-save middleware to calculate attendance statistics
attendanceSchema.pre('save', function(next) {
  if (this.records && this.records.length > 0) {
    this.presentCount = this.records.filter(record => record.status === 'present').length;
    this.absentCount = this.records.filter(record => record.status === 'absent').length;
    this.lateCount = this.records.filter(record => record.status === 'late').length;
    this.halfDayCount = this.records.filter(record => record.status === 'half-day').length;
    this.leaveCount = this.records.filter(record => record.status === 'leave').length;
    
    const totalMarked = this.presentCount + this.absentCount + this.lateCount + this.halfDayCount + this.leaveCount;
    this.attendancePercentage = totalMarked > 0 ? Math.round((this.presentCount / totalMarked) * 100) : 0;
  }
  next();
});

// Method to add attendance record
attendanceSchema.methods.addRecord = function(studentId, status, markedBy, remarks = '') {
  const existingRecord = this.records.find(record => 
    record.student.toString() === studentId.toString()
  );
  
  if (existingRecord) {
    // Update existing record
    existingRecord.status = status;
    existingRecord.remarks = remarks;
    existingRecord.markedBy = markedBy;
    existingRecord.markedAt = new Date();
    
    if (status === 'present' || status === 'late') {
      existingRecord.checkInTime = new Date();
    }
  } else {
    // Add new record
    const newRecord = {
      student: studentId,
      status,
      remarks,
      markedBy,
      markedAt: new Date()
    };
    
    if (status === 'present' || status === 'late') {
      newRecord.checkInTime = new Date();
    }
    
    this.records.push(newRecord);
  }
  
  return this;
};

// Method to update attendance record
attendanceSchema.methods.updateRecord = function(studentId, status, remarks = '') {
  const record = this.records.find(record => 
    record.student.toString() === studentId.toString()
  );
  
  if (record) {
    record.status = status;
    record.remarks = remarks;
    record.markedAt = new Date();
    
    if (status === 'present' || status === 'late') {
      record.checkInTime = record.checkInTime || new Date();
    }
  }
  
  return this;
};

// Method to mark checkout time
attendanceSchema.methods.markCheckout = function(studentId) {
  const record = this.records.find(record => 
    record.student.toString() === studentId.toString()
  );
  
  if (record) {
    record.checkOutTime = new Date();
  }
  
  return this;
};

// Method to lock attendance
attendanceSchema.methods.lockAttendance = function(lockedBy) {
  this.isLocked = true;
  this.lockedBy = lockedBy;
  this.lockedAt = new Date();
  return this;
};

// Method to unlock attendance
attendanceSchema.methods.unlockAttendance = function() {
  this.isLocked = false;
  this.lockedBy = null;
  this.lockedAt = null;
  return this;
};

// Static method to get attendance summary for a date range
attendanceSchema.statics.getAttendanceSummary = async function(schoolId, startDate, endDate, classId = null) {
  const matchStage = {
    school: schoolId,
    date: { $gte: startDate, $lte: endDate }
  };
  
  if (classId) {
    matchStage.class = classId;
  }
  
  return await this.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: null,
        totalDays: { $sum: 1 },
        totalPresent: { $sum: '$presentCount' },
        totalAbsent: { $sum: '$absentCount' },
        totalLate: { $sum: '$lateCount' },
        totalHalfDay: { $sum: '$halfDayCount' },
        totalLeave: { $sum: '$leaveCount' },
        averageAttendance: { $avg: '$attendancePercentage' }
      }
    }
  ]);
};

// Static method to get student attendance for a date range
attendanceSchema.statics.getStudentAttendance = async function(schoolId, studentId, startDate, endDate) {
  return await this.aggregate([
    {
      $match: {
        school: schoolId,
        date: { $gte: startDate, $lte: endDate },
        'records.student': studentId
      }
    },
    { $unwind: '$records' },
    {
      $match: {
        'records.student': studentId
      }
    },
    {
      $project: {
        date: 1,
        status: '$records.status',
        checkInTime: '$records.checkInTime',
        checkOutTime: '$records.checkOutTime',
        remarks: '$records.remarks',
        class: 1
      }
    },
    { $sort: { date: -1 } }
  ]);
};

module.exports = mongoose.model('Attendance', attendanceSchema); 