const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [50, 'Name cannot exceed 50 characters']
  },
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
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters long'],
    select: false
  },
  role: {
    type: String,
    required: [true, 'Role is required'],
    enum: ['admin', 'staff', 'parent', 'student'],
    default: 'staff'
  },
  school: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: [true, 'School reference is required']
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
  profilePicture: {
    type: String,
    default: null
  },
  lastLogin: {
    type: Date,
    default: null
  },
  loginAttempts: {
    type: Number,
    default: 0
  },
  lockUntil: {
    type: Date,
    default: null
  },
  passwordChangedAt: {
    type: Date,
    default: null
  },
  passwordResetToken: String,
  passwordResetExpires: Date,
  // Role-specific fields
  roleData: {
    // For staff/teachers
    staff: {
      subRole: {
        type: String,
        enum: ['teacher', 'accountant', 'librarian', 'counselor', 'principal', 'vice_principal', 'other'],
        default: 'teacher'
      },
      subjects: [{
        type: String,
        trim: true
      }],
      classes: [{
        type: String,
        trim: true
      }],
      department: {
        type: String,
        trim: true
      },
      employeeId: {
        type: String,
        unique: true,
        sparse: true,
        trim: true
      },
      joiningDate: {
        type: Date,
        default: Date.now
      },
      qualification: {
        type: String,
        trim: true
      },
      experience: {
        type: Number,
        default: 0
      }
    },
    // For parents
    parent: {
      children: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }],
      occupation: {
        type: String,
        trim: true
      },
      emergencyContact: {
        name: String,
        phone: String,
        relationship: String
      }
    },
    // For students
    student: {
      rollNumber: {
        type: String,
        required: [true, 'Roll number is required'],
        unique: true,
        trim: true
      },
      registrationNumber: {
        type: String,
        unique: true,
        sparse: true,
        trim: true
      },
      class: {
        type: String,
        required: [true, 'Class is required'],
        trim: true
      },
      section: {
        type: String,
        trim: true
      },
      dateOfBirth: {
        type: Date,
        required: [true, 'Date of birth is required']
      },
      gender: {
        type: String,
        enum: ['male', 'female', 'other'],
        required: [true, 'Gender is required']
      },
      bloodGroup: {
        type: String,
        enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
        trim: true
      },
      address: {
        street: String,
        city: String,
        state: String,
        zipCode: String,
        country: {
          type: String,
          default: 'India'
        }
      },
      parents: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }],
      admissionDate: {
        type: Date,
        default: Date.now
      },
      academicYear: {
        type: String,
        default: new Date().getFullYear().toString()
      }
    }
  },
  // For admin users
  admin: {
    permissions: [{
      type: String,
      enum: [
        'manage_users', 'manage_staff', 'manage_students', 'manage_parents',
        'manage_school_settings', 'view_reports', 'manage_academics',
        'manage_finance', 'manage_attendance', 'manage_exams'
      ]
    }],
    isSuperAdmin: {
      type: Boolean,
      default: false
    }
  }
}, {
  timestamps: true,
  discriminatorKey: 'role'
});

// Indexes
userSchema.index({ email: 1 });
userSchema.index({ phone: 1 });
userSchema.index({ school: 1 });
userSchema.index({ role: 1 });
userSchema.index({ status: 1 });
userSchema.index({ 'roleData.student.rollNumber': 1 });
userSchema.index({ 'roleData.student.registrationNumber': 1 });
userSchema.index({ 'roleData.staff.employeeId': 1 });

// Virtual for full name
userSchema.virtual('fullName').get(function() {
  return this.name;
});

// Virtual for age (for students)
userSchema.virtual('age').get(function() {
  if (this.role === 'student' && this.roleData.student.dateOfBirth) {
    const today = new Date();
    const birthDate = new Date(this.roleData.student.dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    
    return age;
  }
  return null;
});

// Method to check if account is locked
userSchema.methods.isLocked = function() {
  return !!(this.lockUntil && this.lockUntil > Date.now());
};

// Method to generate OTP
userSchema.methods.generateOTP = function(type = 'email') {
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
userSchema.methods.verifyOTP = function(otp, type = 'email') {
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

// Method to check if user is fully verified
userSchema.methods.isFullyVerified = function() {
  return this.isEmailVerified && this.isPhoneVerified;
};

// Method to check password
userSchema.methods.correctPassword = async function(candidatePassword, userPassword) {
  return await bcrypt.compare(candidatePassword, userPassword);
};

// Method to check if password was changed after token was issued
userSchema.methods.changedPasswordAfter = function(JWTTimestamp) {
  if (this.passwordChangedAt) {
    const changedTimestamp = parseInt(this.passwordChangedAt.getTime() / 1000, 10);
    return JWTTimestamp < changedTimestamp;
  }
  return false;
};

// Method to create password reset token
userSchema.methods.createPasswordResetToken = function() {
  const resetToken = crypto.randomBytes(32).toString('hex');
  
  this.passwordResetToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');
  
  this.passwordResetExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
  
  return resetToken;
};

// Pre-save middleware to hash password
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  this.password = await bcrypt.hash(this.password, 12);
  this.passwordChangedAt = Date.now() - 1000;
  next();
});

// Pre-save middleware to update status
userSchema.pre('save', function(next) {
  if (this.isEmailVerified && this.isPhoneVerified && this.status === 'pending') {
    this.status = 'active';
  }
  next();
});

module.exports = mongoose.model('User', userSchema); 