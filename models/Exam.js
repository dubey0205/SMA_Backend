const mongoose = require('mongoose');

// Exam Schema
const examSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Exam name is required'],
    trim: true,
    maxlength: [100, 'Exam name cannot exceed 100 characters']
  },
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
  academicYear: {
    type: String,
    required: [true, 'Academic year is required']
  },
  examType: {
    type: String,
    enum: ['unit_test', 'mid_term', 'final', 'project', 'assignment', 'quiz'],
    required: [true, 'Exam type is required']
  },
  subjects: [{
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true
    },
    maxMarks: {
      type: Number,
      required: [true, 'Maximum marks is required'],
      min: [1, 'Maximum marks must be at least 1']
    },
    passMarks: {
      type: Number,
      required: [true, 'Pass marks is required'],
      min: [0, 'Pass marks cannot be negative']
    },
    weightage: {
      type: Number,
      default: 1,
      min: [0, 'Weightage cannot be negative']
    }
  }],
  examDate: {
    type: Date,
    required: [true, 'Exam date is required']
  },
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
  duration: {
    type: Number, // in minutes
    required: [true, 'Duration is required'],
    min: [1, 'Duration must be at least 1 minute']
  },
  totalMarks: {
    type: Number,
    required: [true, 'Total marks is required'],
    min: [1, 'Total marks must be at least 1']
  },
  isActive: {
    type: Boolean,
    default: true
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
    ref: 'User'
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Created by reference is required']
  }
}, {
  timestamps: true
});

// Exam Result Schema
const examResultSchema = new mongoose.Schema({
  school: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: [true, 'School reference is required']
  },
  exam: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Exam',
    required: [true, 'Exam reference is required']
  },
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Student reference is required']
  },
  class: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class',
    required: [true, 'Class reference is required']
  },
  academicYear: {
    type: String,
    required: [true, 'Academic year is required']
  },
  subjectMarks: [{
    subject: {
      type: String,
      required: [true, 'Subject is required']
    },
    marksObtained: {
      type: Number,
      required: [true, 'Marks obtained is required'],
      min: [0, 'Marks obtained cannot be negative']
    },
    maxMarks: {
      type: Number,
      required: [true, 'Maximum marks is required']
    },
    percentage: {
      type: Number,
      min: [0, 'Percentage cannot be negative'],
      max: [100, 'Percentage cannot exceed 100']
    },
    grade: {
      type: String,
      enum: ['A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'F'],
      required: [true, 'Grade is required']
    },
    remarks: {
      type: String,
      trim: true,
      maxlength: [200, 'Remarks cannot exceed 200 characters']
    }
  }],
  totalMarksObtained: {
    type: Number,
    required: [true, 'Total marks obtained is required'],
    min: [0, 'Total marks obtained cannot be negative']
  },
  totalMaxMarks: {
    type: Number,
    required: [true, 'Total maximum marks is required']
  },
  percentage: {
    type: Number,
    required: [true, 'Percentage is required'],
    min: [0, 'Percentage cannot be negative'],
    max: [100, 'Percentage cannot exceed 100']
  },
  grade: {
    type: String,
    enum: ['A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'F'],
    required: [true, 'Grade is required']
  },
  rank: {
    type: Number,
    min: [1, 'Rank must be at least 1']
  },
  isPassed: {
    type: Boolean,
    required: [true, 'Pass status is required']
  },
  remarks: {
    type: String,
    trim: true,
    maxlength: [500, 'Remarks cannot exceed 500 characters']
  },
  enteredBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Entered by reference is required']
  },
  enteredAt: {
    type: Date,
    default: Date.now
  },
  isPublished: {
    type: Boolean,
    default: false
  },
  publishedAt: {
    type: Date
  }
}, {
  timestamps: true
});

// Report Card Schema
const reportCardSchema = new mongoose.Schema({
  school: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: [true, 'School reference is required']
  },
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Student reference is required']
  },
  class: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class',
    required: [true, 'Class reference is required']
  },
  academicYear: {
    type: String,
    required: [true, 'Academic year is required']
  },
  term: {
    type: String,
    enum: ['first_term', 'second_term', 'final'],
    required: [true, 'Term is required']
  },
  examResults: [{
    exam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exam',
      required: [true, 'Exam reference is required']
    },
    examName: {
      type: String,
      required: [true, 'Exam name is required']
    },
    examType: {
      type: String,
      required: [true, 'Exam type is required']
    },
    totalMarks: {
      type: Number,
      required: [true, 'Total marks is required']
    },
    marksObtained: {
      type: Number,
      required: [true, 'Marks obtained is required']
    },
    percentage: {
      type: Number,
      required: [true, 'Percentage is required']
    },
    grade: {
      type: String,
      required: [true, 'Grade is required']
    },
    rank: {
      type: Number
    }
  }],
  subjectWisePerformance: [{
    subject: {
      type: String,
      required: [true, 'Subject is required']
    },
    totalMarks: {
      type: Number,
      required: [true, 'Total marks is required']
    },
    marksObtained: {
      type: Number,
      required: [true, 'Marks obtained is required']
    },
    percentage: {
      type: Number,
      required: [true, 'Percentage is required']
    },
    grade: {
      type: String,
      required: [true, 'Grade is required']
    },
    averageClassPercentage: {
      type: Number
    }
  }],
  overallPerformance: {
    totalMarks: {
      type: Number,
      required: [true, 'Total marks is required']
    },
    marksObtained: {
      type: Number,
      required: [true, 'Marks obtained is required']
    },
    percentage: {
      type: Number,
      required: [true, 'Percentage is required']
    },
    grade: {
      type: String,
      required: [true, 'Grade is required']
    },
    rank: {
      type: Number
    },
    totalStudents: {
      type: Number
    }
  },
  attendance: {
    totalDays: {
      type: Number,
      default: 0
    },
    presentDays: {
      type: Number,
      default: 0
    },
    absentDays: {
      type: Number,
      default: 0
    },
    percentage: {
      type: Number,
      default: 0
    }
  },
  remarks: {
    classTeacher: {
      type: String,
      trim: true,
      maxlength: [300, 'Class teacher remarks cannot exceed 300 characters']
    },
    principal: {
      type: String,
      trim: true,
      maxlength: [300, 'Principal remarks cannot exceed 300 characters']
    }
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
    ref: 'User'
  },
  generatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Generated by reference is required']
  }
}, {
  timestamps: true
});

// Indexes for better query performance
examSchema.index({ school: 1, class: 1, academicYear: 1 });
examSchema.index({ school: 1, examDate: 1 });
examSchema.index({ school: 1, isActive: 1 });

examResultSchema.index({ school: 1, exam: 1, student: 1 });
examResultSchema.index({ school: 1, student: 1, academicYear: 1 });
examResultSchema.index({ school: 1, class: 1, exam: 1 });

reportCardSchema.index({ school: 1, student: 1, academicYear: 1, term: 1 });
reportCardSchema.index({ school: 1, class: 1, academicYear: 1, term: 1 });

// Pre-save middleware for exam
examSchema.pre('save', function(next) {
  if (this.subjects && this.subjects.length > 0) {
    this.totalMarks = this.subjects.reduce((sum, subject) => sum + subject.maxMarks, 0);
  }
  next();
});

// Pre-save middleware for exam result
examResultSchema.pre('save', function(next) {
  if (this.subjectMarks && this.subjectMarks.length > 0) {
    this.totalMarksObtained = this.subjectMarks.reduce((sum, subject) => sum + subject.marksObtained, 0);
    this.totalMaxMarks = this.subjectMarks.reduce((sum, subject) => sum + subject.maxMarks, 0);
    this.percentage = this.totalMaxMarks > 0 ? Math.round((this.totalMarksObtained / this.totalMaxMarks) * 100) : 0;
    
    // Calculate grade based on percentage
    if (this.percentage >= 90) this.grade = 'A+';
    else if (this.percentage >= 80) this.grade = 'A';
    else if (this.percentage >= 70) this.grade = 'B+';
    else if (this.percentage >= 60) this.grade = 'B';
    else if (this.percentage >= 50) this.grade = 'C+';
    else if (this.percentage >= 40) this.grade = 'C';
    else if (this.percentage >= 33) this.grade = 'D';
    else this.grade = 'F';
    
    // Check if passed (assuming 33% is passing)
    this.isPassed = this.percentage >= 33;
  }
  next();
});

// Method to calculate subject percentage and grade
examResultSchema.methods.calculateSubjectGrade = function(subjectMarks, maxMarks) {
  const percentage = maxMarks > 0 ? Math.round((subjectMarks / maxMarks) * 100) : 0;
  let grade;
  
  if (percentage >= 90) grade = 'A+';
  else if (percentage >= 80) grade = 'A';
  else if (percentage >= 70) grade = 'B+';
  else if (percentage >= 60) grade = 'B';
  else if (percentage >= 50) grade = 'C+';
  else if (percentage >= 40) grade = 'C';
  else if (percentage >= 33) grade = 'D';
  else grade = 'F';
  
  return { percentage, grade };
};

// Method to publish exam results
examResultSchema.methods.publishResult = function() {
  this.isPublished = true;
  this.publishedAt = new Date();
  return this;
};

// Static method to get class performance summary
examResultSchema.statics.getClassPerformance = async function(schoolId, examId, classId) {
  return await this.aggregate([
    {
      $match: {
        school: schoolId,
        exam: examId,
        class: classId
      }
    },
    {
      $group: {
        _id: null,
        totalStudents: { $sum: 1 },
        averagePercentage: { $avg: '$percentage' },
        highestPercentage: { $max: '$percentage' },
        lowestPercentage: { $min: '$percentage' },
        passedStudents: {
          $sum: { $cond: [{ $eq: ['$isPassed', true] }, 1, 0] }
        },
        failedStudents: {
          $sum: { $cond: [{ $eq: ['$isPassed', false] }, 1, 0] }
        }
      }
    }
  ]);
};

// Static method to get student performance history
examResultSchema.statics.getStudentPerformanceHistory = async function(schoolId, studentId, academicYear) {
  return await this.find({
    school: schoolId,
    student: studentId,
    academicYear: academicYear
  }).populate('exam', 'name examType examDate')
    .sort({ 'exam.examDate': 1 });
};

// Method to generate report card
reportCardSchema.methods.generateReportCard = function() {
  return {
    reportCardId: this._id,
    student: this.student,
    class: this.class,
    academicYear: this.academicYear,
    term: this.term,
    overallPerformance: this.overallPerformance,
    subjectWisePerformance: this.subjectWisePerformance,
    attendance: this.attendance,
    remarks: this.remarks,
    generatedAt: this.createdAt
  };
};

// Create models
const Exam = mongoose.model('Exam', examSchema);
const ExamResult = mongoose.model('ExamResult', examResultSchema);
const ReportCard = mongoose.model('ReportCard', reportCardSchema);

module.exports = {
  Exam,
  ExamResult,
  ReportCard
}; 