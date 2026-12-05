const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const RefreshToken = require('../models/RefreshToken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { jwt: cfg } = require('../config/env');

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

const signAccessToken = (user) =>
  jwt.sign({ role: user.role }, cfg.accessSecret, { subject: String(user._id), expiresIn: cfg.accessExpires });

// Issues an access token + refresh token. Only a hash of the refresh token is stored in the DB.
async function issueTokens(user, meta = {}) {
  const refreshToken = jwt.sign({}, cfg.refreshSecret, {
    subject: String(user._id),
    jwtid: crypto.randomUUID(),
    expiresIn: `${cfg.refreshExpiresDays}d`,
  });

  await RefreshToken.create({
    user: user._id,
    tokenHash: sha256(refreshToken),
    expiresAt: new Date(Date.now() + cfg.refreshExpiresDays * 24 * 60 * 60 * 1000),
    userAgent: meta.userAgent,
    ip: meta.ip,
  });

  return { accessToken: signAccessToken(user), refreshToken };
}

// Refresh-token rotation: each token works once. Re-using an old token revokes every session of that user.
async function rotateRefreshToken(token, meta = {}) {
  let payload;
  try {
    payload = jwt.verify(token, cfg.refreshSecret);
  } catch {
    throw new AppError(401, 'Invalid or expired refresh token');
  }

  const stored = await RefreshToken.findOneAndDelete({ tokenHash: sha256(token) });
  if (!stored) {
    await RefreshToken.deleteMany({ user: payload.sub });
    throw new AppError(401, 'Refresh token was already used. Please log in again');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isVerified) throw new AppError(401, 'Account not found or not verified');

  return { user, tokens: await issueTokens(user, meta) };
}

const revokeRefreshToken = (token) => RefreshToken.deleteOne({ tokenHash: sha256(token) });
const revokeAllForUser = (userId) => RefreshToken.deleteMany({ user: userId });

module.exports = { issueTokens, rotateRefreshToken, revokeRefreshToken, revokeAllForUser };
