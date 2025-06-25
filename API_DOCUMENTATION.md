# School Management System API Documentation

## Base URL
```
http://localhost:5000/api
```

## Authentication

### Login
**POST** `/auth/login`

**Request Body:**
```json
{
  "identifier": "admin@school.com",
  "password": "password123",
  "role": "admin"
}
```

**Response:**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "data": {
    "user": {
      "_id": "60f7b3b3b3b3b3b3b3b3b3b3",
      "name": "Admin User",
      "email": "admin@school.com",
      "role": "admin",
      "status": "active"
    }
  }
}
```

### Send OTP
**POST** `/auth/send-otp`

**Request Body:**
```json
{
  "email": "user@example.com",
  "type": "email"
}
```

### Verify OTP
**POST** `/auth/verify-otp`

**Request Body:**
```json
{
  "email": "user@example.com",
  "otp": "123456",
  "type": "email"
}
```

## School Management

### Register School
**POST** `/school/register`

**Request Body:**
```json
{
  "name": "ABC Public School",
  "address": {
    "street": "123 Main Street",
    "city": "Mumbai",
    "state": "Maharashtra",
    "zipCode": "400001",
    "country": "India"
  },
  "affiliationBoard": "CBSE",
  "contactInfo": {
    "email": "info@abcschool.com",
    "phone": "9876543210"
  },
  "representative": {
    "name": "John Doe",
    "email": "john@abcschool.com",
    "phone": "9876543211"
  }
}
```

### Create School Admin
**POST** `/school/:schoolId/admin`

**Request Body:**
```json
{
  "name": "School Admin",
  "email": "admin@school.com",
  "phone": "9876543212",
  "password": "admin123"
}
```

## User Management

### Register Staff Member
**POST** `/staff/register`

**Headers:**
```
Authorization: Bearer <admin_token>
```

**Request Body:**
```json
{
  "name": "Teacher Name",
  "email": "teacher@school.com",
  "phone": "9876543213",
  "password": "teacher123",
  "roleData": {
    "staff": {
      "subRole": "teacher",
      "subjects": ["Mathematics", "Physics"],
      "classes": ["10th", "11th"],
      "employeeId": "EMP001",
      "qualification": "M.Tech",
      "experience": 5
    }
  }
}
```

### Register Parent
**POST** `/parent/register`

**Headers:**
```
Authorization: Bearer <admin_token>
```

**Request Body:**
```json
{
  "name": "Parent Name",
  "email": "parent@example.com",
  "phone": "9876543214",
  "password": "parent123",
  "roleData": {
    "parent": {
      "occupation": "Engineer",
      "emergencyContact": {
        "name": "Emergency Contact",
        "phone": "9876543215",
        "relationship": "Spouse"
      }
    }
  },
  "studentRegistrationNumber": "STU001"
}
```

### Register Student
**POST** `/student/register`

**Headers:**
```
Authorization: Bearer <admin_token>
```

**Request Body:**
```json
{
  "name": "Student Name",
  "email": "student@school.com",
  "phone": "9876543216",
  "roleData": {
    "student": {
      "rollNumber": "R001",
      "registrationNumber": "STU001",
      "class": "10th",
      "section": "A",
      "dateOfBirth": "2005-06-15",
      "gender": "male",
      "bloodGroup": "O+",
      "address": {
        "street": "456 Student Street",
        "city": "Mumbai",
        "state": "Maharashtra",
        "zipCode": "400002"
      }
    }
  },
  "parentEmails": ["parent@example.com"],
  "sendCredentialsToParents": true
}
```

## Dashboard Endpoints

### Admin Dashboard
**GET** `/admin/dashboard`

**Headers:**
```
Authorization: Bearer <admin_token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "school": {
      "id": "60f7b3b3b3b3b3b3b3b3b3b3",
      "name": "ABC Public School",
      "status": "active",
      "affiliationBoard": "CBSE"
    },
    "stats": {
      "total": 150,
      "active": 140,
      "pending": 10,
      "byRole": {
        "admin": { "total": 1, "active": 1, "pending": 0 },
        "staff": { "total": 25, "active": 23, "pending": 2 },
        "parent": { "total": 50, "active": 48, "pending": 2 },
        "student": { "total": 74, "active": 68, "pending": 6 }
      }
    },
    "recentUsers": [...],
    "pendingCount": 10
  }
}
```

### Staff Dashboard
**GET** `/staff/dashboard`

**Headers:**
```
Authorization: Bearer <staff_token>
```

### Parent Dashboard
**GET** `/parent/dashboard`

**Headers:**
```
Authorization: Bearer <parent_token>
```

### Student Dashboard
**GET** `/student/dashboard`

**Headers:**
```
Authorization: Bearer <student_token>
```

## User Management

### Get All Users
**GET** `/user?role=staff&status=active&page=1&limit=10`

**Headers:**
```
Authorization: Bearer <admin_token>
```

### Get Pending Approvals
**GET** `/user/pending`

**Headers:**
```
Authorization: Bearer <admin_token>
```

### Approve User
**PUT** `/user/:userId/approve`

**Headers:**
```
Authorization: Bearer <admin_token>
```

**Request Body:**
```json
{
  "status": "approved",
  "reason": "All documents verified"
}
```

### Bulk Approve Users
**PUT** `/user/bulk-approve`

**Headers:**
```
Authorization: Bearer <admin_token>
```

**Request Body:**
```json
{
  "userIds": ["60f7b3b3b3b3b3b3b3b3b3b3", "60f7b3b3b3b3b3b3b3b3b3b4"],
  "status": "approved",
  "reason": "Bulk approval"
}
```

## Profile Management

### Get Profile
**GET** `/admin/profile` (or `/staff/profile`, `/parent/profile`, `/student/profile`)

**Headers:**
```
Authorization: Bearer <user_token>
```

### Update Profile
**PUT** `/admin/profile` (or `/staff/profile`, `/parent/profile`, `/student/profile`)

**Headers:**
```
Authorization: Bearer <user_token>
```

**Request Body:**
```json
{
  "name": "Updated Name",
  "email": "updated@example.com",
  "phone": "9876543217"
}
```

## Statistics

### Get User Statistics
**GET** `/user/stats?role=student`

**Headers:**
```
Authorization: Bearer <admin_token>
```

### Get Student Statistics
**GET** `/student/stats?class=10th`

**Headers:**
```
Authorization: Bearer <admin_token>
```

### Get School Statistics
**GET** `/school/:schoolId/stats`

**Headers:**
```
Authorization: Bearer <admin_token>
```

## Error Responses

### Validation Error
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "email",
      "message": "Please enter a valid email"
    }
  ]
}
```

### Authentication Error
```json
{
  "success": false,
  "message": "You are not logged in. Please log in to get access."
}
```

### Authorization Error
```json
{
  "success": false,
  "message": "You do not have permission to perform this action"
}
```

### Not Found Error
```json
{
  "success": false,
  "message": "User not found"
}
```

## Testing with cURL

### Login
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "identifier": "admin@school.com",
    "password": "password123",
    "role": "admin"
  }'
```

### Register School
```bash
curl -X POST http://localhost:5000/api/school/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "ABC Public School",
    "address": {
      "street": "123 Main Street",
      "city": "Mumbai",
      "state": "Maharashtra",
      "zipCode": "400001"
    },
    "affiliationBoard": "CBSE",
    "contactInfo": {
      "email": "info@abcschool.com",
      "phone": "9876543210"
    },
    "representative": {
      "name": "John Doe",
      "email": "john@abcschool.com",
      "phone": "9876543211"
    }
  }'
```

### Get Admin Dashboard
```bash
curl -X GET http://localhost:5000/api/admin/dashboard \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

## Postman Collection

You can import this collection into Postman for easier testing:

```json
{
  "info": {
    "name": "School Management System API",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "Authentication",
      "item": [
        {
          "name": "Login",
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"identifier\": \"admin@school.com\",\n  \"password\": \"password123\",\n  \"role\": \"admin\"\n}"
            },
            "url": {
              "raw": "{{base_url}}/auth/login",
              "host": ["{{base_url}}"],
              "path": ["auth", "login"]
            }
          }
        }
      ]
    }
  ],
  "variable": [
    {
      "key": "base_url",
      "value": "http://localhost:5000/api"
    }
  ]
}
```

## Environment Variables for Testing

Create a `.env` file with these test values:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/sma_backend_test
JWT_SECRET=test-secret-key-change-in-production
JWT_EXPIRE=7d
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-test-email@gmail.com
EMAIL_PASS=your-app-password
EMAIL_FROM=noreply@sma.com
TWILIO_ACCOUNT_SID=your-test-twilio-sid
TWILIO_AUTH_TOKEN=your-test-twilio-token
TWILIO_PHONE_NUMBER=+1234567890
OTP_EXPIRE_MINUTES=10
OTP_LENGTH=6
``` 