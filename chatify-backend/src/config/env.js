const path = require('path');
require('dotenv').config();

const required = ['MONGO_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

module.exports = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI,
  clientOrigin: process.env.CLIENT_ORIGIN || '*',
  rateLimit: {
    globalPerMinute: Number(process.env.RATE_LIMIT_PER_MINUTE) || 300,
    authPer15Min: Number(process.env.AUTH_RATE_LIMIT_MAX) || 30,
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessExpires: process.env.JWT_ACCESS_EXPIRES || '15m',
    refreshExpiresDays: Number(process.env.JWT_REFRESH_EXPIRES_DAYS) || 7,
  },
  otp: {
    expiryMinutes: Number(process.env.OTP_EXPIRY_MINUTES) || 10,
    maxAttempts: Number(process.env.OTP_MAX_ATTEMPTS) || 5,
    resendCooldownSeconds: Number(process.env.OTP_RESEND_COOLDOWN_SECONDS) || 60,
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || 'Chat System <no-reply@chatsystem.local>',
  },
  mail: {
    // "brevo" | "resend" | "smtp" | "console". Auto-detected from the keys that are set unless MAIL_PROVIDER is given.
    provider: process.env.MAIL_PROVIDER || (process.env.BREVO_API_KEY ? 'brevo' : process.env.RESEND_API_KEY ? 'resend' : process.env.SMTP_HOST ? 'smtp' : 'console'),
    brevoApiKey: process.env.BREVO_API_KEY || '',
    resendApiKey: process.env.RESEND_API_KEY || '',
    timeoutMs: Number(process.env.MAIL_TIMEOUT_MS) || 10000,
  },
  upload: {
    dir: path.resolve(process.env.UPLOAD_DIR || 'uploads'),
    maxFileSizeMb: Number(process.env.MAX_FILE_SIZE_MB) || 10,
    maxFiles: Number(process.env.MAX_FILES_PER_MESSAGE) || 5,
  },
};