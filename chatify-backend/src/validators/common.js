const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const username = z
  .string().trim().toLowerCase()
  .regex(/^[a-z0-9_.]{3,30}$/, 'Username must be 3-30 characters: letters, numbers, "_" or "."');
const email = z.string().trim().toLowerCase().email('Invalid email address').max(254);
const phone = z.string().trim().regex(/^\+?[0-9]{7,15}$/, 'Phone must be 7-15 digits, optionally starting with "+"');
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');
const otp = z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits');
const name = z.string().trim().min(1, 'Name is required').max(60);

const idParam = (key) => z.object({ [key]: objectId });

module.exports = { objectId, username, email, phone, password, otp, name, idParam };
