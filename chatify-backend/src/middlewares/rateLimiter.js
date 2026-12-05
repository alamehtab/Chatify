const rateLimit = require('express-rate-limit');
const { rateLimit: limits } = require('../config/env');

const make = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message },
  });

module.exports = {
  globalLimiter: make(60 * 1000, limits.globalPerMinute, 'Too many requests, please slow down'),
  authLimiter: make(15 * 60 * 1000, limits.authPer15Min, 'Too many attempts, please try again later'),
};
