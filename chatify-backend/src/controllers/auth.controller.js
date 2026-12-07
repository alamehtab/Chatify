const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { requestMeta } = require('../utils/helpers');
const otpService = require('../services/otp.service');
const tokenService = require('../services/token.service');
const Otp = require('../models/Otp');

// POST /auth/register  -> creates an unverified account and emails an OTP
exports.register = asyncHandler(async (req, res) => {
  console.log("STEP 1: Register started");

  const { name, email, username, phone, password } = req.body;

  const userCount = await User.countDocuments()
  if (userCount > 10) {
    return res.status(401).json({ message: "Cannot register user!" })
  }

  const taken = await User.findOne({ isVerified: true, $or: [{ email }, { username }, { phone }] });
  if (taken) {
    const field = taken.email === email ? 'Email' : taken.username === username ? 'Username' : 'Phone number';
    throw new AppError(409, `${field} is already registered`);
  }
  console.log("STEP 2: User check completed");
  // The same person retrying an unfinished sign-up simply replaces the old pending account.
  const stale = await User.find({ isVerified: false, email }).select('_id');
  if (stale.length) {
    await Otp.deleteMany({ user: { $in: stale.map((u) => u._id) } });
    await User.deleteMany({ _id: { $in: stale.map((u) => u._id) } });
  }

  const user = await User.create({ name, email, username, phone, password });
  console.log("STEP 3: User created");
  await otpService.createOtp({ userId: user._id, purpose: 'register', target: user.email });
  console.log("STEP 4: OTP completed");

  res.status(201).json({ success: true, message: 'Account created. Enter the OTP sent to your email to verify it', data: { email: user.email } });
});

// POST /auth/verify-otp  -> verifies the email, then logs the user in
exports.verifyRegistration = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  const user = await User.findOne({ email, isVerified: false }).sort({ createdAt: -1 });
  if (!user) throw new AppError(400, 'No pending registration found for this email');

  await otpService.verifyOtp({ userId: user._id, purpose: 'register', code: otp });
  user.isVerified = true;
  await user.save(); // a unique-index clash (someone verified the same username first) is returned as 409

  const tokens = await tokenService.issueTokens(user, requestMeta(req));
  res.json({ success: true, message: 'Account verified', data: { user, ...tokens } });
});

// POST /auth/resend-otp
exports.resendOtp = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email, isVerified: false }).sort({ createdAt: -1 });
  if (user) await otpService.createOtp({ userId: user._id, purpose: 'register', target: user.email });
  // Same response whether or not the email exists, so accounts cannot be enumerated.
  res.json({ success: true, message: 'If a pending registration exists, a new OTP has been sent' });
});

// POST /auth/login  { identifier: email | username | phone, password }
exports.login = asyncHandler(async (req, res) => {
  const { identifier, password } = req.body;
  const user = await User.findOne({ $or: [{ email: identifier }, { username: identifier }, { phone: identifier }] })
    .select('+password')
    .sort({ isVerified: -1 });

  if (!user || !(await user.comparePassword(password))) throw new AppError(401, 'Invalid credentials');
  if (!user.isVerified) throw new AppError(403, 'Account not verified. Request a new OTP using /auth/resend-otp');

  const tokens = await tokenService.issueTokens(user, requestMeta(req));
  res.json({ success: true, message: 'Logged in', data: { user, ...tokens } });
});

// POST /auth/refresh  { refreshToken }
exports.refresh = asyncHandler(async (req, res) => {
  const { user, tokens } = await tokenService.rotateRefreshToken(req.body.refreshToken, requestMeta(req));
  res.json({ success: true, data: { user, ...tokens } });
});

// POST /auth/logout  { refreshToken }
exports.logout = asyncHandler(async (req, res) => {
  await tokenService.revokeRefreshToken(req.body.refreshToken);
  res.json({ success: true, message: 'Logged out' });
});

// POST /auth/logout-all  (authenticated)
exports.logoutAll = asyncHandler(async (req, res) => {
  await tokenService.revokeAllForUser(req.user._id);
  res.json({ success: true, message: 'Logged out from all devices' });
});

// POST /auth/forgot-password  { email }
exports.forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email, isVerified: true });
  if (user) {
    try {
      await otpService.createOtp({ userId: user._id, purpose: 'reset_password', target: user.email });
    } catch (err) {
      if (err.statusCode !== 429) throw err; // cooldown is swallowed so the response never reveals the account
    }
  }
  res.json({ success: true, message: 'If an account exists for this email, an OTP has been sent' });
});

// POST /auth/reset-password  { email, otp, newPassword }
exports.resetPassword = asyncHandler(async (req, res) => {
  const { email, otp, newPassword } = req.body;
  const user = await User.findOne({ email, isVerified: true });
  if (!user) throw new AppError(400, 'OTP is invalid or has expired');

  await otpService.verifyOtp({ userId: user._id, purpose: 'reset_password', code: otp });
  user.password = newPassword;
  await user.save();
  await tokenService.revokeAllForUser(user._id); // force every device to log in again

  res.json({ success: true, message: 'Password reset successfully. Please log in again' });
});
