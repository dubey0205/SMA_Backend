const nodemailer = require('nodemailer');

// Create transporter
const createTransporter = () => {
  return nodemailer.createTransporter({
    host: process.env.EMAIL_HOST,
    port: process.env.EMAIL_PORT,
    secure: false, // true for 465, false for other ports
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
};

// Send OTP email
const sendOTPEmail = async (email, otp, name) => {
  try {
    const transporter = createTransporter();
    
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'SMA - Email Verification OTP',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8f9fa;">
          <div style="background-color: #ffffff; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #2c3e50; margin: 0;">School Management System</h1>
              <p style="color: #7f8c8d; margin: 10px 0 0 0;">Email Verification</p>
            </div>
            
            <div style="background-color: #ecf0f1; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
              <h2 style="color: #2c3e50; margin: 0 0 15px 0;">Hello ${name},</h2>
              <p style="color: #34495e; margin: 0 0 15px 0; line-height: 1.6;">
                Thank you for registering with our School Management System. To complete your registration, please use the following OTP to verify your email address:
              </p>
              
              <div style="background-color: #3498db; color: white; padding: 15px; border-radius: 5px; text-align: center; margin: 20px 0;">
                <h1 style="margin: 0; font-size: 32px; letter-spacing: 5px;">${otp}</h1>
              </div>
              
              <p style="color: #e74c3c; font-size: 14px; margin: 15px 0 0 0;">
                <strong>Important:</strong> This OTP will expire in ${process.env.OTP_EXPIRE_MINUTES || 10} minutes. Do not share this OTP with anyone.
              </p>
            </div>
            
            <div style="text-align: center; color: #7f8c8d; font-size: 14px;">
              <p>If you didn't request this verification, please ignore this email.</p>
              <p>&copy; 2024 School Management System. All rights reserved.</p>
            </div>
          </div>
        </div>
      `
    };
    
    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent: %s', info.messageId);
    return true;
  } catch (error) {
    console.error('Email sending failed:', error);
    return false;
  }
};

// Send password reset email
const sendPasswordResetEmail = async (email, resetToken, name) => {
  try {
    const transporter = createTransporter();
    const resetURL = `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;
    
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'SMA - Password Reset Request',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8f9fa;">
          <div style="background-color: #ffffff; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #2c3e50; margin: 0;">School Management System</h1>
              <p style="color: #7f8c8d; margin: 10px 0 0 0;">Password Reset</p>
            </div>
            
            <div style="background-color: #ecf0f1; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
              <h2 style="color: #2c3e50; margin: 0 0 15px 0;">Hello ${name},</h2>
              <p style="color: #34495e; margin: 0 0 15px 0; line-height: 1.6;">
                You requested a password reset for your School Management System account. Click the button below to reset your password:
              </p>
              
              <div style="text-align: center; margin: 25px 0;">
                <a href="${resetURL}" style="background-color: #3498db; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
                  Reset Password
                </a>
              </div>
              
              <p style="color: #e74c3c; font-size: 14px; margin: 15px 0 0 0;">
                <strong>Important:</strong> This link will expire in 10 minutes. If you didn't request this reset, please ignore this email.
              </p>
            </div>
            
            <div style="text-align: center; color: #7f8c8d; font-size: 14px;">
              <p>If the button doesn't work, copy and paste this link: ${resetURL}</p>
              <p>&copy; 2024 School Management System. All rights reserved.</p>
            </div>
          </div>
        </div>
      `
    };
    
    const info = await transporter.sendMail(mailOptions);
    console.log('Password reset email sent: %s', info.messageId);
    return true;
  } catch (error) {
    console.error('Password reset email sending failed:', error);
    return false;
  }
};

// Send welcome email
const sendWelcomeEmail = async (email, name, role) => {
  try {
    const transporter = createTransporter();
    
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'SMA - Welcome to School Management System',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8f9fa;">
          <div style="background-color: #ffffff; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #2c3e50; margin: 0;">School Management System</h1>
              <p style="color: #7f8c8d; margin: 10px 0 0 0;">Welcome aboard!</p>
            </div>
            
            <div style="background-color: #ecf0f1; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
              <h2 style="color: #2c3e50; margin: 0 0 15px 0;">Welcome ${name}!</h2>
              <p style="color: #34495e; margin: 0 0 15px 0; line-height: 1.6;">
                Your account has been successfully created with the role of <strong>${role}</strong>. You can now access the School Management System with your credentials.
              </p>
              
              <div style="background-color: #27ae60; color: white; padding: 15px; border-radius: 5px; text-align: center; margin: 20px 0;">
                <p style="margin: 0; font-weight: bold;">Account Status: Active</p>
              </div>
              
              <p style="color: #34495e; margin: 15px 0 0 0; line-height: 1.6;">
                If you have any questions or need assistance, please contact your school administrator.
              </p>
            </div>
            
            <div style="text-align: center; color: #7f8c8d; font-size: 14px;">
              <p>&copy; 2024 School Management System. All rights reserved.</p>
            </div>
          </div>
        </div>
      `
    };
    
    const info = await transporter.sendMail(mailOptions);
    console.log('Welcome email sent: %s', info.messageId);
    return true;
  } catch (error) {
    console.error('Welcome email sending failed:', error);
    return false;
  }
};

// Send account approval notification
const sendApprovalNotification = async (email, name, status, role) => {
  try {
    const transporter = createTransporter();
    
    const statusColor = status === 'approved' ? '#27ae60' : '#e74c3c';
    const statusText = status === 'approved' ? 'Approved' : 'Rejected';
    
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: email,
      subject: `SMA - Account ${statusText}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8f9fa;">
          <div style="background-color: #ffffff; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #2c3e50; margin: 0;">School Management System</h1>
              <p style="color: #7f8c8d; margin: 10px 0 0 0;">Account Status Update</p>
            </div>
            
            <div style="background-color: #ecf0f1; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
              <h2 style="color: #2c3e50; margin: 0 0 15px 0;">Hello ${name},</h2>
              <p style="color: #34495e; margin: 0 0 15px 0; line-height: 1.6;">
                Your account registration for the role of <strong>${role}</strong> has been reviewed by the administrator.
              </p>
              
              <div style="background-color: ${statusColor}; color: white; padding: 15px; border-radius: 5px; text-align: center; margin: 20px 0;">
                <p style="margin: 0; font-weight: bold; font-size: 18px;">Status: ${statusText.toUpperCase()}</p>
              </div>
              
              ${status === 'approved' ? 
                '<p style="color: #34495e; margin: 15px 0 0 0; line-height: 1.6;">Your account is now active. You can log in to the system and start using all available features.</p>' :
                '<p style="color: #34495e; margin: 15px 0 0 0; line-height: 1.6;">Your account registration has been rejected. Please contact the school administrator for more information.</p>'
              }
            </div>
            
            <div style="text-align: center; color: #7f8c8d; font-size: 14px;">
              <p>&copy; 2024 School Management System. All rights reserved.</p>
            </div>
          </div>
        </div>
      `
    };
    
    const info = await transporter.sendMail(mailOptions);
    console.log('Approval notification email sent: %s', info.messageId);
    return true;
  } catch (error) {
    console.error('Approval notification email sending failed:', error);
    return false;
  }
};

module.exports = {
  sendOTPEmail,
  sendPasswordResetEmail,
  sendWelcomeEmail,
  sendApprovalNotification
}; 