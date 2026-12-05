const { z } = require('zod');
const { username, email, phone, password, otp, name } = require('./common');

module.exports = {
  register: { body: z.object({ name, email, username, phone, password }) },
  verifyOtp: { body: z.object({ email, otp }) },
  resendOtp: { body: z.object({ email }) },
  login: {
    body: z.object({
      identifier: z.string().trim().toLowerCase().min(1, 'Email, username or phone is required'),
      password: z.string().min(1, 'Password is required'),
    }),
  },
  refresh: { body: z.object({ refreshToken: z.string().min(1, 'refreshToken is required') }) },
  forgotPassword: { body: z.object({ email }) },
  resetPassword: { body: z.object({ email, otp, newPassword: password }) },
};
