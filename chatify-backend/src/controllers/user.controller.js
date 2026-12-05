const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex, requestMeta } = require('../utils/helpers');
const otpService = require('../services/otp.service');
const tokenService = require('../services/token.service');

const FIELD_LABELS = { email: 'Email', username: 'Username', phone: 'Phone number' };

exports.getMe = (req, res) => res.json({ success: true, data: { user: req.user } });

exports.updateProfile = asyncHandler(async (req, res) => {
  req.user.name = req.body.name;
  await req.user.save();
  res.json({ success: true, data: { user: req.user } });
});

// PATCH /users/me/password  { currentPassword, newPassword }
exports.changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(req.body.currentPassword))) throw new AppError(400, 'Current password is incorrect');

  user.password = req.body.newPassword;
  await user.save();
  await tokenService.revokeAllForUser(user._id);
  const tokens = await tokenService.issueTokens(user, requestMeta(req)); // keep the current device logged in
  res.json({ success: true, message: 'Password changed. Other devices were logged out', data: tokens });
});

// Step 1 of changing email / username / phone: POST /users/me/change/request { field, value }
exports.requestChange = asyncHandler(async (req, res) => {
  const { field, value } = req.body;
  if (req.user[field] === value) throw new AppError(400, `That is already your ${field}`);
  if (await User.exists({ [field]: value, isVerified: true, _id: { $ne: req.user._id } })) {
    throw new AppError(409, `${FIELD_LABELS[field]} is already in use`);
  }

  // An email change is confirmed on the NEW address; everything else on the current one.
  const target = field === 'email' ? value : req.user.email;
  await otpService.createOtp({ userId: req.user._id, purpose: 'change_profile', target, payload: { field, value } });
  res.json({ success: true, message: `An OTP has been sent to ${target}` });
});

// Step 2: POST /users/me/change/confirm { otp }
exports.confirmChange = asyncHandler(async (req, res) => {
  const { payload } = await otpService.verifyOtp({ userId: req.user._id, purpose: 'change_profile', code: req.body.otp });
  const { field, value } = payload;

  if (await User.exists({ [field]: value, isVerified: true, _id: { $ne: req.user._id } })) {
    throw new AppError(409, `${FIELD_LABELS[field]} is already in use`);
  }
  req.user[field] = value;
  await req.user.save();
  res.json({ success: true, message: `${FIELD_LABELS[field]} updated`, data: { user: req.user } });
});

// GET /users/search?q=john  -> prefix match on username, hides the caller and users who blocked the caller
exports.searchUsers = asyncHandler(async (req, res) => {
  const users = await User.find({
    isVerified: true,
    username: new RegExp(`^${escapeRegex(req.query.q.toLowerCase())}`),
    _id: { $ne: req.user._id },
    blockedUsers: { $ne: req.user._id },
  })
    .select('name username')
    .sort({ username: 1 })
    .limit(20)
    .lean();

  const blocked = new Set(req.user.blockedUsers.map(String));
  res.json({
    success: true,
    data: { users: users.map((u) => ({ id: u._id, name: u.name, username: u.username, isBlocked: blocked.has(String(u._id)) })) },
  });
});

exports.blockUser = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  if (userId === String(req.user._id)) throw new AppError(400, 'You cannot block yourself');
  if (!(await User.exists({ _id: userId, isVerified: true }))) throw new AppError(404, 'User not found');

  await User.updateOne({ _id: req.user._id }, { $addToSet: { blockedUsers: userId } });
  res.json({ success: true, message: 'User blocked' });
});

exports.unblockUser = asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $pull: { blockedUsers: req.params.userId } });
  res.json({ success: true, message: 'User unblocked' });
});

exports.listBlocked = asyncHandler(async (req, res) => {
  const users = await User.find({ _id: { $in: req.user.blockedUsers } }).select('name username').lean();
  res.json({ success: true, data: { users: users.map((u) => ({ id: u._id, name: u.name, username: u.username })) } });
});

// GET /users (admin only)
exports.adminList = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;
  const [users, total] = await Promise.all([
    User.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(),
  ]);
  res.json({ success: true, data: { users, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
});
