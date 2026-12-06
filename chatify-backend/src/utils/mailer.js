const nodemailer = require('nodemailer');
const { smtp, env, otp } = require('../config/env');

const transporter = smtp.host
  ? nodemailer.createTransport({
    host: smtp.host,
    port: 467,
    secure: false,
    auth: {
      user: smtp.user,
      pass: smtp.pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  })
  : null;

if (transporter) {
  transporter.verify((error) => {
    if (error) {
      console.log("SMTP ERROR:", error.message);
    } else {
      console.log("SMTP CONNECTED SUCCESSFULLY");
    }
  });
}

if (!transporter && env === 'production') {
  console.warn('SMTP is not configured: OTP emails cannot be delivered in production.');
}

const SUBJECTS = {
  register: 'Verify your account',
  reset_password: 'Reset your password',
  change_profile: 'Confirm your profile change',
};

async function sendOtpEmail(to, code, purpose) {
  const subject = SUBJECTS[purpose] || 'Your verification code';

  // Development fallback: print the OTP instead of sending an email.
  if (!transporter) {
    console.log(`[DEV MAIL] to=${to} | ${subject} | OTP=${code}`);
    return;
  }

  const text = `Your verification code is ${code}. It expires in ${otp.expiryMinutes} minutes. If you did not request this, ignore this email.`;
  console.log("EMAIL STEP 1: Sending email");

  await transporter.sendMail({
    from: smtp.from,
    to,
    subject,
    text,
    html: `<p>Your verification code is:</p><h2 style="letter-spacing:4px">${code}</h2><p>It expires in ${otp.expiryMinutes} minutes. If you did not request this, you can ignore this email.</p>`,
  });
  console.log("EMAIL STEP 2: Email sent successfully");
}

module.exports = { sendOtpEmail };
