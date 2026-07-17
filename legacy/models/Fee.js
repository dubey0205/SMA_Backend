const mongoose = require('mongoose');

// Fee Structure Schema
const feeStructureSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Fee structure name is required'],
    trim: true,
    maxlength: [100, 'Fee structure name cannot exceed 100 characters']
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
  feeTypes: [{
    name: {
      type: String,
      required: [true, 'Fee type name is required'],
      trim: true
    },
    amount: {
      type: Number,
      required: [true, 'Fee amount is required'],
      min: [0, 'Fee amount cannot be negative']
    },
    frequency: {
      type: String,
      enum: ['monthly', 'quarterly', 'half-yearly', 'yearly', 'one-time'],
      required: [true, 'Fee frequency is required']
    },
    dueDate: {
      type: Date,
      required: [true, 'Due date is required']
    },
    isOptional: {
      type: Boolean,
      default: false
    },
    description: {
      type: String,
      trim: true,
      maxlength: [200, 'Description cannot exceed 200 characters']
    }
  }],
  totalAmount: {
    type: Number,
    required: [true, 'Total amount is required'],
    min: [0, 'Total amount cannot be negative']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Created by reference is required']
  }
}, {
  timestamps: true
});

// Student Fee Schema
const studentFeeSchema = new mongoose.Schema({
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
  feeStructure: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'FeeStructure',
    required: [true, 'Fee structure reference is required']
  },
  academicYear: {
    type: String,
    required: [true, 'Academic year is required']
  },
  feeDetails: [{
    feeType: {
      type: String,
      required: [true, 'Fee type is required']
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0, 'Amount cannot be negative']
    },
    dueDate: {
      type: Date,
      required: [true, 'Due date is required']
    },
    status: {
      type: String,
      enum: ['pending', 'paid', 'partial', 'overdue', 'waived'],
      default: 'pending'
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: [0, 'Paid amount cannot be negative']
    },
    paidDate: {
      type: Date
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'cheque', 'online', 'bank_transfer'],
      required: function() { return this.status === 'paid' || this.status === 'partial'; }
    },
    receiptNumber: {
      type: String,
      trim: true
    },
    remarks: {
      type: String,
      trim: true,
      maxlength: [200, 'Remarks cannot exceed 200 characters']
    },
    collectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }],
  totalAmount: {
    type: Number,
    required: [true, 'Total amount is required'],
    min: [0, 'Total amount cannot be negative']
  },
  totalPaid: {
    type: Number,
    default: 0,
    min: [0, 'Total paid cannot be negative']
  },
  totalPending: {
    type: Number,
    default: 0,
    min: [0, 'Total pending cannot be negative']
  },
  totalOverdue: {
    type: Number,
    default: 0,
    min: [0, 'Total overdue cannot be negative']
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'partial', 'paid', 'overdue'],
    default: 'pending'
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Payment History Schema
const paymentHistorySchema = new mongoose.Schema({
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
  studentFee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'StudentFee',
    required: [true, 'Student fee reference is required']
  },
  feeType: {
    type: String,
    required: [true, 'Fee type is required']
  },
  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [0, 'Amount cannot be negative']
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'cheque', 'online', 'bank_transfer'],
    required: [true, 'Payment method is required']
  },
  receiptNumber: {
    type: String,
    required: [true, 'Receipt number is required'],
    trim: true
  },
  paymentDate: {
    type: Date,
    required: [true, 'Payment date is required'],
    default: Date.now
  },
  collectedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Collected by reference is required']
  },
  remarks: {
    type: String,
    trim: true,
    maxlength: [200, 'Remarks cannot exceed 200 characters']
  },
  status: {
    type: String,
    enum: ['success', 'pending', 'failed', 'refunded'],
    default: 'success'
  }
}, {
  timestamps: true
});

// Indexes for better query performance
feeStructureSchema.index({ school: 1, class: 1, academicYear: 1 });
feeStructureSchema.index({ school: 1, isActive: 1 });

studentFeeSchema.index({ school: 1, student: 1, academicYear: 1 });
studentFeeSchema.index({ school: 1, class: 1, paymentStatus: 1 });
studentFeeSchema.index({ school: 1, 'feeDetails.dueDate': 1 });

paymentHistorySchema.index({ school: 1, student: 1, paymentDate: 1 });
paymentHistorySchema.index({ school: 1, collectedBy: 1 });
paymentHistorySchema.index({ receiptNumber: 1 }, { unique: true });

// Pre-save middleware for fee structure
feeStructureSchema.pre('save', function(next) {
  if (this.feeTypes && this.feeTypes.length > 0) {
    this.totalAmount = this.feeTypes.reduce((sum, fee) => sum + fee.amount, 0);
  }
  next();
});

// Pre-save middleware for student fee
studentFeeSchema.pre('save', function(next) {
  if (this.feeDetails && this.feeDetails.length > 0) {
    this.totalPaid = this.feeDetails.reduce((sum, fee) => sum + fee.paidAmount, 0);
    this.totalPending = this.feeDetails.reduce((sum, fee) => {
      if (fee.status === 'pending') return sum + (fee.amount - fee.paidAmount);
      return sum;
    }, 0);
    this.totalOverdue = this.feeDetails.reduce((sum, fee) => {
      if (fee.status === 'overdue') return sum + (fee.amount - fee.paidAmount);
      return sum;
    }, 0);
    
    // Update payment status
    if (this.totalOverdue > 0) {
      this.paymentStatus = 'overdue';
    } else if (this.totalPending > 0) {
      this.paymentStatus = this.totalPaid > 0 ? 'partial' : 'pending';
    } else {
      this.paymentStatus = 'paid';
    }
  }
  next();
});

// Method to add payment to student fee
studentFeeSchema.methods.addPayment = function(feeType, amount, paymentMethod, receiptNumber, collectedBy, remarks = '') {
  const feeDetail = this.feeDetails.find(fee => fee.feeType === feeType);
  
  if (feeDetail) {
    const newPaidAmount = feeDetail.paidAmount + amount;
    feeDetail.paidAmount = newPaidAmount;
    feeDetail.paidDate = new Date();
    feeDetail.paymentMethod = paymentMethod;
    feeDetail.receiptNumber = receiptNumber;
    feeDetail.collectedBy = collectedBy;
    feeDetail.remarks = remarks;
    
    // Update status
    if (newPaidAmount >= feeDetail.amount) {
      feeDetail.status = 'paid';
    } else if (newPaidAmount > 0) {
      feeDetail.status = 'partial';
    }
    
    // Check if overdue
    if (feeDetail.dueDate < new Date() && feeDetail.status !== 'paid') {
      feeDetail.status = 'overdue';
    }
  }
  
  return this;
};

// Method to generate fee receipt
studentFeeSchema.methods.generateReceipt = function() {
  return {
    receiptNumber: `RCP-${this.school}-${Date.now()}`,
    student: this.student,
    class: this.class,
    academicYear: this.academicYear,
    totalAmount: this.totalAmount,
    totalPaid: this.totalPaid,
    totalPending: this.totalPending,
    paymentStatus: this.paymentStatus,
    generatedAt: new Date()
  };
};

// Static method to get fee summary for a school
studentFeeSchema.statics.getFeeSummary = async function(schoolId, academicYear = null) {
  const matchStage = { school: schoolId };
  if (academicYear) {
    matchStage.academicYear = academicYear;
  }
  
  return await this.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: null,
        totalStudents: { $sum: 1 },
        totalAmount: { $sum: '$totalAmount' },
        totalPaid: { $sum: '$totalPaid' },
        totalPending: { $sum: '$totalPending' },
        totalOverdue: { $sum: '$totalOverdue' },
        paidStudents: {
          $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, 1, 0] }
        },
        partialStudents: {
          $sum: { $cond: [{ $eq: ['$paymentStatus', 'partial'] }, 1, 0] }
        },
        pendingStudents: {
          $sum: { $cond: [{ $eq: ['$paymentStatus', 'pending'] }, 1, 0] }
        },
        overdueStudents: {
          $sum: { $cond: [{ $eq: ['$paymentStatus', 'overdue'] }, 1, 0] }
        }
      }
    }
  ]);
};

// Static method to get overdue fees
studentFeeSchema.statics.getOverdueFees = async function(schoolId, days = 30) {
  const overdueDate = new Date();
  overdueDate.setDate(overdueDate.getDate() - days);
  
  return await this.find({
    school: schoolId,
    'feeDetails.dueDate': { $lt: overdueDate },
    'feeDetails.status': { $in: ['pending', 'partial'] }
  }).populate('student', 'name email phone')
    .populate('class', 'name section');
};

// Create models
const FeeStructure = mongoose.model('FeeStructure', feeStructureSchema);
const StudentFee = mongoose.model('StudentFee', studentFeeSchema);
const PaymentHistory = mongoose.model('PaymentHistory', paymentHistorySchema);

module.exports = {
  FeeStructure,
  StudentFee,
  PaymentHistory
}; 