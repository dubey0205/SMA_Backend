# School Management System Backend

A comprehensive backend API for a modern School Management System with role-based access control, OTP verification, and user management.

## Features

### 🔐 Authentication & Security
- JWT-based authentication
- Role-based access control (Admin, Staff, Parent, Student)
- OTP verification via email and SMS
- Password reset functionality
- Account approval system
- Rate limiting and security middleware

### 🏫 School Management
- School registration with verification
- Multiple affiliation board support (CBSE, ICSE, IB, State Board)
- School settings and configuration
- Academic year management

### 👥 User Management
- **Admin**: Full system access with permissions
- **Staff/Teachers**: Subject and class assignments, student management
- **Parents**: Child linking, profile management
- **Students**: Academic information, parent linking

### 📧 Communication
- Email notifications (OTP, welcome, approval)
- SMS notifications via Twilio
- Automated credential sharing

### 📊 Analytics & Reporting
- User statistics by role
- Student demographics
- Dashboard data for all user types

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT (JSON Web Tokens)
- **Email**: Nodemailer
- **SMS**: Twilio
- **Validation**: Express-validator
- **Security**: Helmet, CORS, Rate limiting

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd SMA_Backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   ```bash
   cp env.example .env
   ```
   
   Configure the following environment variables:
   ```env
   # Server Configuration
   PORT=5000
   NODE_ENV=development
   
   # MongoDB Configuration
   MONGODB_URI=mongodb://localhost:27017/sma_backend
   
   # JWT Configuration
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
   JWT_EXPIRE=7d
   
   # Email Configuration
   EMAIL_HOST=smtp.gmail.com
   EMAIL_PORT=587
   EMAIL_USER=your-email@gmail.com
   EMAIL_PASS=your-app-password
   EMAIL_FROM=noreply@sma.com
   
   # SMS Configuration (Twilio)
   TWILIO_ACCOUNT_SID=your-twilio-account-sid
   TWILIO_AUTH_TOKEN=your-twilio-auth-token
   TWILIO_PHONE_NUMBER=+1234567890
   
   # OTP Configuration
   OTP_EXPIRE_MINUTES=10
   OTP_LENGTH=6
   ```

4. **Start the server**
   ```bash
   # Development
   npm run dev
   
   # Production
   npm start
   ```

## API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/send-otp` - Send OTP for verification
- `POST /api/auth/verify-otp` - Verify OTP
- `POST /api/auth/forgot-password` - Request password reset
- `POST /api/auth/reset-password/:token` - Reset password
- `PUT /api/auth/change-password` - Change password
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - Logout

### School Management
- `POST /api/school/register` - Register new school
- `POST /api/school/send-otp` - Send school OTP
- `POST /api/school/verify-otp` - Verify school OTP
- `POST /api/school/:schoolId/admin` - Create school admin
- `GET /api/school/:id` - Get school details
- `PUT /api/school/:id` - Update school
- `GET /api/school/:id/stats` - Get school statistics

### User Management
- `GET /api/user` - Get all users (with filtering)
- `GET /api/user/pending` - Get pending approvals
- `GET /api/user/stats` - Get user statistics
- `GET /api/user/:id` - Get single user
- `PUT /api/user/:id` - Update user
- `PUT /api/user/:id/approve` - Approve/reject user
- `PUT /api/user/bulk-approve` - Bulk approve users
- `DELETE /api/user/:id` - Delete user

### Admin Routes
- `GET /api/admin/dashboard` - Admin dashboard
- `GET /api/admin/profile` - Admin profile
- `PUT /api/admin/profile` - Update admin profile
- `GET /api/admin/settings` - Get system settings
- `PUT /api/admin/settings` - Update system settings
- `GET /api/admin/permissions` - Get admin permissions
- `PUT /api/admin/permissions` - Update admin permissions

### Staff Routes
- `POST /api/staff/register` - Register staff member
- `GET /api/staff` - Get all staff members
- `GET /api/staff/dashboard` - Staff dashboard
- `GET /api/staff/profile` - Staff profile
- `PUT /api/staff/profile` - Update staff profile
- `GET /api/staff/:id` - Get single staff member
- `PUT /api/staff/:id` - Update staff member
- `PUT /api/staff/:id/approve` - Approve staff member

### Parent Routes
- `POST /api/parent/register` - Register parent
- `GET /api/parent` - Get all parents
- `GET /api/parent/dashboard` - Parent dashboard
- `GET /api/parent/profile` - Parent profile
- `PUT /api/parent/profile` - Update parent profile
- `GET /api/parent/:id` - Get single parent
- `PUT /api/parent/:id` - Update parent
- `PUT /api/parent/:id/approve` - Approve parent

### Student Routes
- `POST /api/student/register` - Register student
- `GET /api/student` - Get all students
- `GET /api/student/stats` - Get student statistics
- `GET /api/student/dashboard` - Student dashboard
- `GET /api/student/profile` - Student profile
- `PUT /api/student/profile` - Update student profile
- `GET /api/student/:id` - Get single student
- `PUT /api/student/:id` - Update student

## Database Models

### School Model
- Basic information (name, address, affiliation board)
- Contact information
- Representative details
- Verification status
- Settings and academic year configuration

### User Model
- Base user fields (name, email, phone, password)
- Role-based data (admin, staff, parent, student)
- Verification and approval status
- Profile information
- Relationships (parents-children, staff-classes)

## Role-Based Access Control

### Admin
- Full system access
- User management (create, read, update, delete)
- School settings management
- Approval system
- Analytics and reporting

### Staff/Teachers
- Student and parent management
- Class and subject assignments
- Limited approval permissions
- Profile management

### Parents
- View own profile and children
- Limited profile updates
- Access to child information

### Students
- View own profile
- Limited profile updates
- Access to academic information

## Workflow

### School Registration
1. School representative registers with basic information
2. Email OTP verification
3. Phone OTP verification
4. Admin account creation
5. School becomes active

### User Registration
1. Admin/Staff creates user account
2. User receives OTP for verification
3. User verifies email and phone
4. Admin approves account
5. User can access system

### Student-Parent Linking
1. Student registration with parent emails
2. Automatic linking of existing parents
3. Parent notification of new child
4. Credential sharing (optional)

## Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcrypt for password security
- **Rate Limiting**: Prevents abuse
- **Input Validation**: Comprehensive validation for all inputs
- **CORS Protection**: Cross-origin request protection
- **Helmet**: Security headers
- **Account Locking**: Protection against brute force attacks

## Error Handling

- Comprehensive error handling with meaningful messages
- Validation errors with field-specific feedback
- HTTP status codes for different error types
- Development vs production error responses

## Testing

```bash
# Run tests
npm test

# Run tests with coverage
npm run test:coverage
```

## Deployment

### Prerequisites
- Node.js 14+ 
- MongoDB 4.4+
- SMTP server (Gmail, SendGrid, etc.)
- Twilio account (for SMS)

### Production Setup
1. Set `NODE_ENV=production`
2. Configure production MongoDB
3. Set up email and SMS services
4. Use strong JWT secret
5. Enable HTTPS
6. Set up monitoring and logging

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For support and questions, please contact the development team or create an issue in the repository. 
