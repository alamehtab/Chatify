
const { Resend } = require('resend');
const { otp } = require('../config/env');

const resend = new Resend(process.env.RESEND_API_KEY);

const SUBJECTS = {
  register: 'Verify your account',
  reset_password: 'Reset your password',
  change_profile: 'Confirm your profile change',
};

async function sendOtpEmail(to, code, purpose) {
  if (!process.env.RESEND_API_KEY) {
    throw new Error('RESEND_API_KEY is not configured');
  }

  const subject = SUBJECTS[purpose] || 'Your verification code';

  const text = `Your verification code is ${code}. It expires in ${otp.expiryMinutes} minutes. If you did not request this, ignore this email.`;

  const { data, error } = await resend.emails.send({
    from: process.env.MAIL_FROM || 'Chatify <onboarding@resend.dev>',
    to,
    subject,
    text,
    html: `
      <p>Your verification code is:</p>
      <h2 style="letter-spacing:4px">${code}</h2>
      <p>It expires in ${otp.expiryMinutes} minutes.</p>
      <p>If you did not request this, ignore this email.</p>
    `,
  });

  if (error) {
    console.error('Resend email error:', error);
    throw new Error(error.message || 'Failed to send OTP email');
  }

  console.log('OTP email sent successfully:', data.id);
}

module.exports = { sendOtpEmail };
