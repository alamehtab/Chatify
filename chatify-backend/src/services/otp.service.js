const crypto = require('crypto');
const Otp = require('../models/Otp');
const AppError = require('../utils/AppError');
const { sendOtpEmail } = require('../utils/mailer');
const { otp: cfg, jwt } = require('../config/env');

const hashCode = (userId, purpose, code) =>
  crypto.createHmac('sha256', jwt.refreshSecret).update(`${userId}:${purpose}:${code}`).digest('hex');

// Creates a 6-digit OTP (stored hashed), replaces any previous one and emails it to `target`.
async function createOtp({ userId, purpose, target, payload = null }) {
  console.log("OTP STEP 1: Started");

  const since = new Date(Date.now() - cfg.resendCooldownSeconds * 1000);
  console.log("OTP STEP 2: Existing OTP checked");

  if (await Otp.exists({ user: userId, purpose, createdAt: { $gt: since } })) {
    throw new AppError(429, `Please wait ${cfg.resendCooldownSeconds} seconds before requesting another OTP`);
  }

  await Otp.deleteMany({ user: userId, purpose });
  console.log("OTP STEP 3: Old OTP deleted");

  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const doc = await Otp.create({
    user: userId,
    purpose,
    target,
    payload,
    codeHash: hashCode(userId, purpose, code),
    expiresAt: new Date(Date.now() + cfg.expiryMinutes * 60 * 1000),
  });
  console.log("OTP STEP 4: OTP saved");

  try {
    await sendOtpEmail(target, code, purpose);
    console.log("OTP STEP 5: Email sent");

  } catch (err) {
    console.error('Failed to send OTP email:', err.message);
    await doc.deleteOne();
    throw new AppError(502, 'Could not send the OTP email. Please try again later.');
  }
}

// Verifies an OTP. Returns the OTP document (with its payload) and consumes it on success.
async function verifyOtp({ userId, purpose, code }) {
  const otp = await Otp.findOne({ user: userId, purpose });
  if (!otp || otp.expiresAt < new Date()) throw new AppError(400, 'OTP is invalid or has expired');

  if (otp.attempts >= cfg.maxAttempts) {
    await otp.deleteOne();
    throw new AppError(400, 'Too many incorrect attempts. Please request a new OTP');
  }

  const expected = Buffer.from(otp.codeHash);
  const actual = Buffer.from(hashCode(userId, purpose, code));
  if (!crypto.timingSafeEqual(expected, actual)) {
    await Otp.updateOne({ _id: otp._id }, { $inc: { attempts: 1 } });
    throw new AppError(400, 'Incorrect OTP');
  }

  await otp.deleteOne();
  return otp;
}

module.exports = { createOtp, verifyOtp };
