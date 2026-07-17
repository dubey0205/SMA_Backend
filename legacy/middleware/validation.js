const { body, validationResult } = require('express-validator');

// Handle validation errors
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(error => ({
        field: error.path,
        message: error.msg
      }))
    });
  }
  next();
};

// School registration validation
const validateSchoolRegistration = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('School name is required')
    .isLength({ max: 100 })
    .withMessage('School name cannot exceed 100 characters'),
  
  body('address.street')
    .trim()
    .notEmpty()
    .withMessage('Street address is required'),
  
  body('address.city')
    .trim()
    .notEmpty()
    .withMessage('City is required'),
  
  body('address.state')
    .trim()
    .notEmpty()
    .withMessage('State is required'),
  
  body('address.zipCode')
    .trim()
    .notEmpty()
    .withMessage('ZIP code is required'),
  
  body('affiliationBoard')
    .trim()
    .notEmpty()
    .withMessage('Affiliation board is required')
    .isIn(['CBSE', 'ICSE', 'IB', 'State Board', 'Other'])
    .withMessage('Invalid affiliation board'),
  
  body('contactInfo.email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please enter a valid email'),
  
  body('contactInfo.phone')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required')
    .matches(/^[0-9]{10,15}$/)
    .withMessage('Please enter a valid phone number'),
  
  body('representative.name')
    .trim()
    .notEmpty()
    .withMessage('Representative name is required'),
  
  body('representative.email')
    .trim()
    .notEmpty()
    .withMessage('Representative email is required')
    .isEmail()
    .withMessage('Please enter a valid email'),
  
  body('representative.phone')
    .trim()
    .notEmpty()
    .withMessage('Representative phone is required')
    .matches(/^[0-9]{10,15}$/)
    .withMessage('Please enter a valid phone number'),
  
  handleValidationErrors
];

// Admin creation validation
const validateAdminCreation = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 50 })
    .withMessage('Name cannot exceed 50 characters'),
  
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please enter a valid email'),
  
  body('phone')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required')
    .matches(/^[0-9]{10,15}$/)
    .withMessage('Please enter a valid phone number'),
  
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  
  handleValidationErrors
];

// Staff registration validation
const validateStaffRegistration = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 50 })
    .withMessage('Name cannot exceed 50 characters'),
  
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please enter a valid email'),
  
  body('phone')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required')
    .matches(/^[0-9]{10,15}$/)
    .withMessage('Please enter a valid phone number'),
  
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  
  body('roleData.staff.subRole')
    .optional()
    .isIn(['teacher', 'accountant', 'librarian', 'counselor', 'principal', 'vice_principal', 'other'])
    .withMessage('Invalid sub-role'),
  
  body('roleData.staff.subjects')
    .optional()
    .isArray()
    .withMessage('Subjects must be an array'),
  
  body('roleData.staff.classes')
    .optional()
    .isArray()
    .withMessage('Classes must be an array'),
  
  body('roleData.staff.employeeId')
    .optional()
    .trim()
    .isLength({ min: 3 })
    .withMessage('Employee ID must be at least 3 characters long'),
  
  body('roleData.staff.qualification')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Qualification cannot exceed 100 characters'),
  
  body('roleData.staff.experience')
    .optional()
    .isInt({ min: 0, max: 50 })
    .withMessage('Experience must be between 0 and 50 years'),
  
  handleValidationErrors
];

// Parent registration validation
const validateParentRegistration = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 50 })
    .withMessage('Name cannot exceed 50 characters'),
  
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please enter a valid email'),
  
  body('phone')
    .trim()
    .notEmpty()
    .withMessage('Phone number is required')
    .matches(/^[0-9]{10,15}$/)
    .withMessage('Please enter a valid phone number'),
  
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  
  body('roleData.parent.occupation')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Occupation cannot exceed 100 characters'),
  
  body('roleData.parent.emergencyContact.name')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Emergency contact name cannot exceed 50 characters'),
  
  body('roleData.parent.emergencyContact.phone')
    .optional()
    .matches(/^[0-9]{10,15}$/)
    .withMessage('Please enter a valid emergency contact phone number'),
  
  body('roleData.parent.emergencyContact.relationship')
    .optional()
    .trim()
    .isLength({ max: 30 })
    .withMessage('Relationship cannot exceed 30 characters'),
  
  handleValidationErrors
];

// Student registration validation
const validateStudentRegistration = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 50 })
    .withMessage('Name cannot exceed 50 characters'),
  
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Please enter a valid email'),
  
  body('phone')
    .optional()
    .matches(/^[0-9]{10,15}$/)
    .withMessage('Please enter a valid phone number'),
  
  body('roleData.student.rollNumber')
    .trim()
    .notEmpty()
    .withMessage('Roll number is required')
    .isLength({ min: 3, max: 20 })
    .withMessage('Roll number must be between 3 and 20 characters'),
  
  body('roleData.student.registrationNumber')
    .optional()
    .trim()
    .isLength({ min: 5, max: 20 })
    .withMessage('Registration number must be between 5 and 20 characters'),
  
  body('roleData.student.class')
    .trim()
    .notEmpty()
    .withMessage('Class is required')
    .isLength({ max: 10 })
    .withMessage('Class cannot exceed 10 characters'),
  
  body('roleData.student.section')
    .optional()
    .trim()
    .isLength({ max: 5 })
    .withMessage('Section cannot exceed 5 characters'),
  
  body('roleData.student.dateOfBirth')
    .notEmpty()
    .withMessage('Date of birth is required')
    .isISO8601()
    .withMessage('Please enter a valid date of birth'),
  
  body('roleData.student.gender')
    .trim()
    .notEmpty()
    .withMessage('Gender is required')
    .isIn(['male', 'female', 'other'])
    .withMessage('Invalid gender'),
  
  body('roleData.student.bloodGroup')
    .optional()
    .isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'])
    .withMessage('Invalid blood group'),
  
  body('roleData.student.address.street')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Street address cannot exceed 100 characters'),
  
  body('roleData.student.address.city')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('City cannot exceed 50 characters'),
  
  body('roleData.student.address.state')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('State cannot exceed 50 characters'),
  
  body('roleData.student.address.zipCode')
    .optional()
    .trim()
    .isLength({ max: 10 })
    .withMessage('ZIP code cannot exceed 10 characters'),
  
  handleValidationErrors
];

// Login validation
const validateLogin = [
  body('identifier')
    .trim()
    .notEmpty()
    .withMessage('Email, phone, or roll number is required'),
  
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  
  body('role')
    .trim()
    .notEmpty()
    .withMessage('Role is required')
    .isIn(['admin', 'staff', 'parent', 'student'])
    .withMessage('Invalid role'),
  
  handleValidationErrors
];

// OTP validation
const validateOTP = [
  body('otp')
    .trim()
    .notEmpty()
    .withMessage('OTP is required')
    .isLength({ min: 6, max: 6 })
    .withMessage('OTP must be 6 digits')
    .isNumeric()
    .withMessage('OTP must contain only numbers'),
  
  body('type')
    .optional()
    .isIn(['email', 'phone'])
    .withMessage('Invalid OTP type'),
  
  handleValidationErrors
];

// Password reset validation
const validatePasswordReset = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please enter a valid email'),
  
  handleValidationErrors
];

// New password validation
const validateNewPassword = [
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one lowercase letter, one uppercase letter, and one number'),
  
  body('confirmPassword')
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Password confirmation does not match password');
      }
      return true;
    }),
  
  handleValidationErrors
];

// User update validation
const validateUserUpdate = [
  body('name')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Name cannot exceed 50 characters'),
  
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Please enter a valid email'),
  
  body('phone')
    .optional()
    .matches(/^[0-9]{10,15}$/)
    .withMessage('Please enter a valid phone number'),
  
  handleValidationErrors
];

module.exports = {
  handleValidationErrors,
  validateSchoolRegistration,
  validateAdminCreation,
  validateStaffRegistration,
  validateParentRegistration,
  validateStudentRegistration,
  validateLogin,
  validateOTP,
  validatePasswordReset,
  validateNewPassword,
  validateUserUpdate
}; 