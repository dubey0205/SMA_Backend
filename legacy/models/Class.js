const mongoose = require('mongoose');

const classSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Class name is required'],
    trim: true,
    maxlength: [20, 'Class name cannot exceed 20 characters']
  },
  section: {
    type: String,
    required: [true, 'Section is required'],
    trim: true,
    maxlength: [5, 'Section cannot exceed 5 characters']
  },
  school: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: [true, 'School reference is required']
  },
  academicYear: {
    type: String,
    required: [true, 'Academic year is required'],
    default: new Date().getFullYear().toString()
  },
  classTeacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Class teacher is required']
  },
  subjects: [{
    name: {
      type: String,
      required: [true, 'Subject name is required'],
      trim: true
    },
    code: {
      type: String,
      required: [true, 'Subject code is required'],
      trim: true
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Subject teacher is required']
    },
    isActive: {
      type: Boolean,
      default: true
    }
  }],
  students: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  maxStudents: {
    type: Number,
    default: 40,
    min: [1, 'Maximum students must be at least 1']
  },
  schedule: {
    startTime: {
      type: String,
      required: [true, 'Start time is required'],
      match: [/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Please enter a valid time format (HH:MM)']
    },
    endTime: {
      type: String,
      required: [true, 'End time is required'],
      match: [/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Please enter a valid time format (HH:MM)']
    },
    days: [{
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
      required: [true, 'At least one day is required']
    }]
  },
  roomNumber: {
    type: String,
    trim: true,
    maxlength: [10, 'Room number cannot exceed 10 characters']
  },
  capacity: {
    type: Number,
    default: 40,
    min: [1, 'Capacity must be at least 1']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  }
}, {
  timestamps: true
});

// Indexes for better query performance
classSchema.index({ school: 1, academicYear: 1 });
classSchema.index({ school: 1, name: 1, section: 1 });
classSchema.index({ classTeacher: 1 });
classSchema.index({ 'subjects.teacher': 1 });

// Virtual for full class name
classSchema.virtual('fullName').get(function() {
  return `${this.name}-${this.section}`;
});

// Virtual for current student count
classSchema.virtual('currentStudentCount').get(function() {
  return this.students.length;
});

// Virtual for available seats
classSchema.virtual('availableSeats').get(function() {
  return this.maxStudents - this.students.length;
});

// Method to check if class is full
classSchema.methods.isFull = function() {
  return this.students.length >= this.maxStudents;
};

// Method to add student to class
classSchema.methods.addStudent = function(studentId) {
  if (this.isFull()) {
    throw new Error('Class is full');
  }
  if (!this.students.includes(studentId)) {
    this.students.push(studentId);
  }
  return this;
};

// Method to remove student from class
classSchema.methods.removeStudent = function(studentId) {
  this.students = this.students.filter(id => id.toString() !== studentId.toString());
  return this;
};

// Method to add subject
classSchema.methods.addSubject = function(subjectData) {
  const existingSubject = this.subjects.find(subject => 
    subject.code === subjectData.code || subject.name === subjectData.name
  );
  
  if (existingSubject) {
    throw new Error('Subject already exists');
  }
  
  this.subjects.push(subjectData);
  return this;
};

// Method to remove subject
classSchema.methods.removeSubject = function(subjectCode) {
  this.subjects = this.subjects.filter(subject => subject.code !== subjectCode);
  return this;
};

// Pre-save middleware to validate times
classSchema.pre('save', function(next) {
  if (this.schedule.startTime && this.schedule.endTime) {
    const startTime = new Date(`2000-01-01 ${this.schedule.startTime}`);
    const endTime = new Date(`2000-01-01 ${this.schedule.endTime}`);
    
    if (startTime >= endTime) {
      return next(new Error('End time must be after start time'));
    }
  }
  next();
});

module.exports = mongoose.model('Class', classSchema); 