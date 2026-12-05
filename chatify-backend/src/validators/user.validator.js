const { z } = require('zod');
const { username, email, phone, password, otp, name, idParam } = require('./common');

module.exports = {
  search: { query: z.object({ q: z.string().trim().min(1, 'Search term is required').max(30) }) },
  updateProfile: { body: z.object({ name }) },
  changePassword: { body: z.object({ currentPassword: z.string().min(1), newPassword: password }) },
  requestChange: {
    body: z.discriminatedUnion('field', [
      z.object({ field: z.literal('email'), value: email }),
      z.object({ field: z.literal('username'), value: username }),
      z.object({ field: z.literal('phone'), value: phone }),
    ]),
  },
  confirmChange: { body: z.object({ otp }) },
  userIdParam: { params: idParam('userId') },
  adminList: {
    query: z.object({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    }),
  },
};
