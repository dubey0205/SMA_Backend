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

## Class Management

### Get All Classes
**GET** `/class`

**Headers:**
```
Authorization: Bearer <token>
```

**Query Parameters:**
- `academicYear` (optional): Filter by academic year
- `isActive` (optional): Filter by active status

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "60f7b3b3b3b3b3b3b3b3b3b3",
      "name": "10th",
      "section": "A",
      "academicYear": "2024-25",
      "classTeacher": {
        "_id": "60f7b3b3b3b3b3b3b3b3b3b4",
        "name": "Teacher Name",
        "email": "teacher@school.com"
      },
      "subjects": [
        {
          "name": "Mathematics",
          "code": "MATH101",
          "teacher": "60f7b3b3b3b3b3b3b3b3b3b4"
        }
      ],
      "students": ["60f7b3b3b3b3b3b3b3b3b3b5"],
      "maxStudents": 40,
      "schedule": {
        "startTime": "08:00",
        "endTime": "14:00",
        "days": ["monday", "tuesday", "wednesday", "thursday", "friday"]
      },
      "roomNumber": "101",
      "isActive": true
    }
  ],
  "count": 1
}
```

### Create Class
**POST** `/class`

**Headers:**
```
Authorization: Bearer <admin_token>
```

**Request Body:**
```json
{
  "name": "10th",
  "section": "A",
  "academicYear": "2024-25",
  "classTeacher": "60f7b3b3b3b3b3b3b3b3b3b4",
  "subjects": [
    {
      "name": "Mathematics",
      "code": "MATH101",
      "teacher": "60f7b3b3b3b3b3b3b3b3b3b4"
    },
    {
      "name": "Science",
      "code": "SCI101",
      "teacher": "60f7b3b3b3b3b3b3b3b3b3b6"
    }
  ],
  "maxStudents": 40,
  "schedule": {
    "startTime": "08:00",
    "endTime": "14:00",
    "days": ["monday", "tuesday", "wednesday", "thursday", "friday"]
  },
  "roomNumber": "101",
  "description": "Class 10th Section A"
}
```

### Add Student to Class
**POST** `/class/:classId/students`

**Headers:**
```
Authorization: Bearer <admin_token>
```

**Request Body:**
```json
{
  "studentId": "60f7b3b3b3b3b3b3b3b3b3b5"
}
```

## Attendance Management

### Get Class Attendance
**GET** `/attendance/class/:classId?date=2024-01-15`

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "_id": "60f7b3b3b3b3b3b3b3b3b3b7",
    "school": "60f7b3b3b3b3b3b3b3b3b3b1",
    "class": "60f7b3b3b3b3b3b3b3b3b3b3",
    "date": "2024-01-15T00:00:00.000Z",
    "records": [
      {
        "student": {
          "_id": "60f7b3b3b3b3b3b3b3b3b3b5",
          "name": "Student Name",
          "email": "student@school.com"
        },
        "status": "present",
        "checkInTime": "2024-01-15T08:00:00.000Z",
        "remarks": "",
        "markedBy": "60f7b3b3b3b3b3b3b3b3b4"
      }
    ],
    "totalStudents": 1,
    "presentCount": 1,
    "absentCount": 0,
    "attendancePercentage": 100
  }
}
```

### Mark Attendance
**POST** `/attendance/class/:classId`

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "date": "2024-01-15",
  "records": [
    {
      "studentId": "60f7b3b3b3b3b3b3b3b3b3b5",
      "status": "present",
      "remarks": ""
    },
    {
      "studentId": "60f7b3b3b3b3b3b3b3b3b3b6",
      "status": "absent",
      "remarks": "Sick leave"
    }
  ]
}
```

### Get Attendance Summary
**GET** `/attendance/summary?startDate=2024-01-01&endDate=2024-01-31&classId=60f7b3b3b3b3b3b3b3b3b3b3`

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "totalDays": 22,
    "totalPresent": 440,
    "totalAbsent": 44,
    "totalLate": 22,
    "averageAttendance": 88.5
  }
}
```

## Fee Management

### Get Fee Structures
**GET** `/fee/structures`

**Headers:**
```
Authorization: Bearer <token>
```

**Query Parameters:**
- `classId` (optional): Filter by class
- `academicYear` (optional): Filter by academic year
- `isActive` (optional): Filter by active status

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "60f7b3b3b3b3b3b3b3b3b3b8",
      "name": "Class 10 Fee Structure 2024-25",
      "class": {
        "_id": "60f7b3b3b3b3b3b3b3b3b3",
        "name": "10th",
        "section": "A"
      },
      "academicYear": "2024-25",
      "feeTypes": [
        {
          "name": "Tuition Fee",
          "amount": 5000,
          "frequency": "monthly",
          "dueDate": "2024-01-05T00:00:00.000Z"
        },
        {
          "name": "Library Fee",
          "amount": 500,
          "frequency": "yearly",
          "dueDate": "2024-04-01T00:00:00.000Z"
        }
      ],
      "totalAmount": 5500,
      "isActive": true
    }
  ],
  "count": 1
}
```

### Create Fee Structure
**POST** `/fee/structures`

**Headers:**
```
Authorization: Bearer <admin_token>
```

**Request Body:**
```json
{
  "name": "Class 10 Fee Structure 2024-25",
  "class": "60f7b3b3b3b3b3b3b3b3b3b3",
  "academicYear": "2024-25",
  "feeTypes": [
    {
      "name": "Tuition Fee",
      "amount": 5000,
      "frequency": "monthly",
      "dueDate": "2024-01-05"
    },
    {
      "name": "Library Fee",
      "amount": 500,
      "frequency": "yearly",
      "dueDate": "2024-04-01"
    }
  ]
}
```

### Get Student Fees
**GET** `/fee/students?studentId=60f7b3b3b3b3b3b3b3b3b3b5`

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "60f7b3b3b3b3b3b3b3b3b3b9",
      "student": {
        "_id": "60f7b3b3b3b3b3b3b3b3b3b5",
        "name": "Student Name",
        "email": "student@school.com"
      },
      "class": {
        "_id": "60f7b3b3b3b3b3b3b3b3b3b3",
        "name": "10th",
        "section": "A"
      },
      "feeStructure": {
        "_id": "60f7b3b3b3b3b3b3b3b3b3b8",
        "name": "Class 10 Fee Structure 2024-25"
      },
      "academicYear": "2024-25",
      "feeDetails": [
        {
          "feeType": "Tuition Fee",
          "amount": 5000,
          "dueDate": "2024-01-05T00:00:00.000Z",
          "status": "paid",
          "paidAmount": 5000,
          "paidDate": "2024-01-03T00:00:00.000Z"
        }
      ],
      "totalAmount": 5500,
      "totalPaid": 5000,
      "totalPending": 500,
      "paymentStatus": "partial"
    }
  ],
  "count": 1
}
```

### Add Payment
**POST** `/fee/students/:feeId/payments`

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "feeType": "Library Fee",
  "amount": 500,
  "paymentMethod": "cash",
  "receiptNumber": "RCP001",
  "remarks": "Library fee payment"
}
```

### Get Fee Summary
**GET** `/fee/summary?academicYear=2024-25`

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "totalStudents": 100,
    "totalAmount": 550000,
    "totalPaid": 450000,
    "totalPending": 100000,
    "totalOverdue": 25000,
    "paidStudents": 80,
    "partialStudents": 15,
    "pendingStudents": 5
  }
}
```

## Exam Management

### Get All Exams
**GET** `/exam`

**Headers:**
```
Authorization: Bearer <token>
```

**Query Parameters:**
- `classId` (optional): Filter by class
- `academicYear` (optional): Filter by academic year
- `examType` (optional): Filter by exam type
- `isActive` (optional): Filter by active status

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "60f7b3b3b3b3b3b3b3b3b3b10",
      "name": "Mid Term Examination",
      "class": {
        "_id": "60f7b3b3b3b3b3b3b3b3b3b3",
        "name": "10th",
        "section": "A"
      },
      "academicYear": "2024-25",
      "examType": "mid_term",
      "subjects": [
        {
          "subject": "Mathematics",
          "maxMarks": 100,
          "passMarks": 33
        },
        {
          "subject": "Science",
          "maxMarks": 100,
          "passMarks": 33
        }
      ],
      "examDate": "2024-02-15T00:00:00.000Z",
      "startTime": "09:00",
      "endTime": "12:00",
      "duration": 180,
      "totalMarks": 200,
      "isActive": true,
      "isPublished": false
    }
  ],
  "count": 1
}
```

### Create Exam
**POST** `/exam`

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "name": "Mid Term Examination",
  "class": "60f7b3b3b3b3b3b3b3b3b3b3",
  "academicYear": "2024-25",
  "examType": "mid_term",
  "subjects": [
    {
      "subject": "Mathematics",
      "maxMarks": 100,
      "passMarks": 33
    },
    {
      "subject": "Science",
      "maxMarks": 100,
      "passMarks": 33
    }
  ],
  "examDate": "2024-02-15",
  "startTime": "09:00",
  "endTime": "12:00",
  "duration": 180
}
```

### Add Exam Result
**POST** `/exam/:examId/results`

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "studentId": "60f7b3b3b3b3b3b3b3b3b3b5",
  "subjectMarks": [
    {
      "subject": "Mathematics",
      "marksObtained": 85,
      "maxMarks": 100
    },
    {
      "subject": "Science",
      "marksObtained": 90,
      "maxMarks": 100
    }
  ],
  "remarks": "Good performance"
}
```

### Get Exam Results
**GET** `/exam/:examId/results`

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "60f7b3b3b3b3b3b3b3b3b3b11",
      "exam": "60f7b3b3b3b3b3b3b3b3b3b10",
      "student": {
        "_id": "60f7b3b3b3b3b3b3b3b3b3b5",
        "name": "Student Name",
        "email": "student@school.com"
      },
      "class": {
        "_id": "60f7b3b3b3b3b3b3b3b3b3b3",
        "name": "10th",
        "section": "A"
      },
      "subjectMarks": [
        {
          "subject": "Mathematics",
          "marksObtained": 85,
          "maxMarks": 100,
          "percentage": 85,
          "grade": "A"
        }
      ],
      "totalMarksObtained": 175,
      "totalMaxMarks": 200,
      "percentage": 87.5,
      "grade": "A",
      "isPassed": true
    }
  ],
  "count": 1
}
```

### Generate Report Card
**POST** `/exam/report-cards/generate`

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "studentId": "60f7b3b3b3b3b3b3b3b3b3b5",
  "academicYear": "2024-25",
  "term": "first_term",
  "examResults": [
    {
      "exam": "60f7b3b3b3b3b3b3b3b3b3b10",
      "examName": "Mid Term Examination",
      "examType": "mid_term",
      "totalMarks": 200,
      "marksObtained": 175,
      "percentage": 87.5,
      "grade": "A"
    }
  ],
  "subjectWisePerformance": [
    {
      "subject": "Mathematics",
      "totalMarks": 100,
      "marksObtained": 85,
      "percentage": 85,
      "grade": "A"
    }
  ],
  "overallPerformance": {
    "totalMarks": 200,
    "marksObtained": 175,
    "percentage": 87.5,
    "grade": "A"
  },
  "attendance": {
    "totalDays": 90,
    "presentDays": 85,
    "absentDays": 5,
    "percentage": 94.4
  },
  "remarks": {
    "classTeacher": "Good academic performance",
    "principal": "Keep up the good work"
  }
}
```

## Notification Management

### Get All Notifications
**GET** `/notification`

**Headers:**
```
Authorization: Bearer <token>
```

**Query Parameters:**
- `type` (optional): Filter by notification type
- `priority` (optional): Filter by priority
- `targetAudience` (optional): Filter by target audience
- `isPublished` (optional): Filter by published status

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "60f7b3b3b3b3b3b3b3b3b3b12",
      "title": "Parent-Teacher Meeting",
      "content": "Parent-teacher meeting scheduled for next week",
      "type": "event",
      "priority": "high",
      "targetAudience": ["parent", "staff"],
      "targetClasses": ["60f7b3b3b3b3b3b3b3b3b3b3"],
      "isPublished": true,
      "publishedAt": "2024-01-10T10:00:00.000Z",
      "publishedBy": {
        "_id": "60f7b3b3b3b3b3b3b3b3b3b4",
        "name": "Admin User",
        "email": "admin@school.com"
      }
    }
  ],
  "count": 1
}
```

### Get User Notifications
**GET** `/notification/user?unreadOnly=true&page=1&limit=20`

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "60f7b3b3b3b3b3b3b3b3b3b13",
      "notification": {
        "_id": "60f7b3b3b3b3b3b3b3b3b3b12",
        "title": "Parent-Teacher Meeting",
        "content": "Parent-teacher meeting scheduled for next week",
        "type": "event",
        "priority": "high"
      },
      "isRead": false,
      "readAt": null
    }
  ],
  "page": 1,
  "limit": 20
}
```

### Create Notification
**POST** `/notification`

**Headers:**
```
Authorization: Bearer <token>
```

**Request Body:**
```json
{
  "title": "Parent-Teacher Meeting",
  "content": "Parent-teacher meeting scheduled for next week",
  "type": "event",
  "priority": "high",
  "targetAudience": ["parent", "staff"],
  "targetClasses": ["60f7b3b3b3b3b3b3b3b3b3b3"],
  "scheduledFor": "2024-01-15T10:00:00.000Z",
  "expiresAt": "2024-01-20T23:59:59.000Z"
}
```

### Mark Notification as Read
**PATCH** `/notification/:id/read`

**Headers:**
```
Authorization: Bearer <token>
```

### Mark All Notifications as Read
**PATCH** `/notification/read-all`

**Headers:**
```
Authorization: Bearer <token>
```

### Get Unread Count
**GET** `/notification/unread/count`

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "unreadCount": 5
  }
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
      "id": "60f7b3b3b3b3b3b3b3b3b3b1",
      "name": "ABC Public School",
      "status": "active",
      "affiliationBoard": "CBSE"
    },
    "stats": {
      "users": {
        "total": 150,
        "active": 140,
        "pending": 10,
        "byRole": {
          "admin": { "total": 1, "active": 1, "pending": 0 },
          "staff": { "total": 20, "active": 18, "pending": 2 },
          "student": { "total": 100, "active": 95, "pending": 5 },
          "parent": { "total": 29, "active": 26, "pending": 3 }
        }
      },
      "classes": {
        "totalClasses": 10,
        "activeClasses": 10,
        "totalStudents": 400,
        "averageClassSize": 40
      },
      "attendance": {
        "totalDays": 22,
        "totalPresent": 8800,
        "totalAbsent": 440,
        "averageAttendance": 95.2
      },
      "fees": {
        "totalStudents": 100,
        "totalAmount": 550000,
        "totalPaid": 450000,
        "totalPending": 100000,
        "totalOverdue": 25000
      },
      "exams": {
        "totalExams": 5,
        "publishedExams": 3,
        "activeExams": 5
      },
      "notifications": {
        "totalNotifications": 25,
        "publishedNotifications": 20,
        "urgentNotifications": 3
      }
    },
    "recentActivities": {
      "users": [...],
      "classes": [...],
      "exams": [...],
      "notifications": [...]
    },
    "pendingCount": 10
  }
}
```

## Error Responses

All endpoints may return the following error responses:

### 400 Bad Request
```json
{
  "success": false,
  "message": "Validation error message"
}
```

### 401 Unauthorized
```json
{
  "success": false,
  "message": "Access token required"
}
```

### 403 Forbidden
```json
{
  "success": false,
  "message": "Access denied"
}
```

### 404 Not Found
```json
{
  "success": false,
  "message": "Resource not found"
}
```

### 500 Internal Server Error
```json
{
  "success": false,
  "message": "Internal server error"
}
```

## Rate Limiting

The API implements rate limiting to prevent abuse:
- **Window**: 15 minutes
- **Limit**: 100 requests per IP address per window
- **Headers**: Rate limit information is included in response headers

## Authentication

All protected endpoints require a valid JWT token in the Authorization header:
```
Authorization: Bearer <your_jwt_token>
```

## Role-Based Access Control

The system supports the following roles with different permissions:

- **Admin**: Full access to all features
- **Staff**: Access to assigned classes, attendance, exams, and limited user management
- **Student**: Access to own data, attendance, grades, and notifications
- **Parent**: Access to child's data, attendance, grades, fees, and notifications

## Testing the API

You can test the API using tools like:
- Postman
- cURL
- Thunder Client (VS Code extension)
- Any HTTP client

### Example cURL Commands

**Login:**
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "identifier": "admin@school.com",
    "password": "password123",
    "role": "admin"
  }'
```

**Get Dashboard:**
```bash
curl -X GET http://localhost:5000/api/admin/dashboard \
  -H "Authorization: Bearer <your_token>"
```

**Create Class:**
```bash
curl -X POST http://localhost:5000/api/class \
  -H "Authorization: Bearer <your_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "10th",
    "section": "A",
    "academicYear": "2024-25",
    "classTeacher": "60f7b3b3b3b3b3b3b3b3b3b4",
    "subjects": [
      {
        "name": "Mathematics",
        "code": "MATH101",
        "teacher": "60f7b3b3b3b3b3b3b3b3b3b4"
      }
    ],
    "maxStudents": 40,
    "schedule": {
      "startTime": "08:00",
      "endTime": "14:00",
      "days": ["monday", "tuesday", "wednesday", "thursday", "friday"]
    },
    "roomNumber": "101"
  }'
``` 