const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const schoolSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'School name is required'],
    trim: true,
    maxlength: [100, 'School name cannot exceed 100 characters']
  },
  address: {
    street: {
      type: String,
      required: [true, 'Street address is required'],
      trim: true
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true
    },
    state: {
      type: String,
      required: [true, 'State is required'],
      trim: true
    },
    zipCode: {
      type: String,
      required: [true, 'ZIP code is required'],
      trim: true
    },
    country: {
      type: String,
      required: [true, 'Country is required'],
      trim: true,
      default: 'India'
    }
  },
  affiliationBoard: {
    type: String,
    required: [true, 'Affiliation board is required'],
    enum: ['CBSE', 'ICSE', 'IB', 'State Board', 'Other'],
    trim: true
  },
  contactInfo: {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      unique: true,
      trim: true,
      match: [/^[0-9]{10,15}$/, 'Please enter a valid phone number']
    }
  },
  representative: {
    name: {
      type: String,
      required: [true, 'Representative name is required'],
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Representative email is required'],
      lowercase: true,
      trim: true
    },
    phone: {
      type: String,
      required: [true, 'Representative phone is required'],
      trim: true
    }
  },
  status: {
    type: String,
    enum: ['pending', 'active', 'suspended', 'inactive'],
    default: 'pending'
  },
  isEmailVerified: {
    type: Boolean,
    default: false
  },
  isPhoneVerified: {
    type: Boolean,
    default: false
  },
  emailOTP: {
    code: String,
    expiresAt: Date
  },
  phoneOTP: {
    code: String,
    expiresAt: Date
  },
  settings: {
    allowStudentLogin: {
      type: Boolean,
      default: true
    },
    allowParentLogin: {
      type: Boolean,
      default: true
    },
    requireParentApproval: {
      type: Boolean,
      default: true
    },
    defaultStudentPassword: {
      type: String,
      default: 'School@123'
    }
  },
  academicYear: {
    current: {
      type: String,
      default: new Date().getFullYear().toString()
    },
    startDate: {
      type: Date,
      default: new Date(new Date().getFullYear(), 5, 1) // June 1st
    },
    endDate: {
      type: Date,
      default: new Date(new Date().getFullYear() + 1, 4, 31) // May 31st next year
    }
  }
}, {
  timestamps: true
});

// Indexes for better query performance
schoolSchema.index({ 'contactInfo.email': 1 });
schoolSchema.index({ 'contactInfo.phone': 1 });
schoolSchema.index({ status: 1 });
schoolSchema.index({ affiliationBoard: 1 });

// Virtual for full address
schoolSchema.virtual('fullAddress').get(function() {
  return `${this.address.street}, ${this.address.city}, ${this.address.state} ${this.address.zipCode}, ${this.address.country}`;
});

// Method to generate OTP
schoolSchema.methods.generateOTP = function(type = 'email') {
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + parseInt(process.env.OTP_EXPIRE_MINUTES || 10) * 60 * 1000);
  
  if (type === 'email') {
    this.emailOTP = { code: otp, expiresAt };
  } else {
    this.phoneOTP = { code: otp, expiresAt };
  }
  
  return otp;
};

// Method to verify OTP
schoolSchema.methods.verifyOTP = function(otp, type = 'email') {
  const otpData = type === 'email' ? this.emailOTP : this.phoneOTP;
  
  if (!otpData || !otpData.code || !otpData.expiresAt) {
    return false;
  }
  
  if (new Date() > otpData.expiresAt) {
    return false;
  }
  
  if (otpData.code !== otp) {
    return false;
  }
  
  // Mark as verified
  if (type === 'email') {
    this.isEmailVerified = true;
    this.emailOTP = undefined;
  } else {
    this.isPhoneVerified = true;
    this.phoneOTP = undefined;
  }
  
  return true;
};

// Method to check if school is fully verified
schoolSchema.methods.isFullyVerified = function() {
  return this.isEmailVerified && this.isPhoneVerified;
};

// Pre-save middleware to update status
schoolSchema.pre('save', function(next) {
  if (this.isEmailVerified && this.isPhoneVerified && this.status === 'pending') {
    this.status = 'active';
  }
  next();
});

module.exports = mongoose.model('School', schoolSchema); 