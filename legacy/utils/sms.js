const twilio = require('twilio');

// Initialize Twilio client
const client = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// Send OTP via SMS
const sendOTPSMS = async (phone, otp, name) => {
  try {
    const message = await client.messages.create({
      body: `SMA: Hello ${name}, your verification OTP is ${otp}. Valid for ${process.env.OTP_EXPIRE_MINUTES || 10} minutes. Do not share this OTP.`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: phone
    });
    
    console.log('SMS sent: %s', message.sid);
    return true;
  } catch (error) {
    console.error('SMS sending failed:', error);
    return false;
  }
};

// Send account approval notification via SMS
const sendApprovalSMS = async (phone, name, status, role) => {
  try {
    const statusText = status === 'approved' ? 'approved' : 'rejected';
    const message = await client.messages.create({
      body: `SMA: Hello ${name}, your ${role} account has been ${statusText}. ${status === 'approved' ? 'You can now log in to the system.' : 'Please contact administrator for details.'}`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: phone
    });
    
    console.log('Approval SMS sent: %s', message.sid);
    return true;
  } catch (error) {
    console.error('Approval SMS sending failed:', error);
    return false;
  }
};

// Send welcome SMS
const sendWelcomeSMS = async (phone, name, role) => {
  try {
    const message = await client.messages.create({
      body: `SMA: Welcome ${name}! Your ${role} account is now active. You can log in to the School Management System.`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: phone
    });
    
    console.log('Welcome SMS sent: %s', message.sid);
    return true;
  } catch (error) {
    console.error('Welcome SMS sending failed:', error);
    return false;
  }
};

// Send password reset notification via SMS
const sendPasswordResetSMS = async (phone, name) => {
  try {
    const message = await client.messages.create({
      body: `SMA: Hello ${name}, your password has been reset successfully. If you didn't request this, please contact administrator immediately.`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: phone
    });
    
    console.log('Password reset SMS sent: %s', message.sid);
    return true;
  } catch (error) {
    console.error('Password reset SMS sending failed:', error);
    return false;
  }
};

module.exports = {
  sendOTPSMS,
  sendApprovalSMS,
  sendWelcomeSMS,
  sendPasswordResetSMS
}; 