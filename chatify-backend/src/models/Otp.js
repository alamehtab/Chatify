const mongoose = require('mongoose');

const { Schema } = mongoose;

const otpSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    purpose: { type: String, enum: ['register', 'reset_password', 'change_profile'], required: true },
    target: { type: String, required: true }, // email the OTP was sent to
    codeHash: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, default: null }, // e.g. { field: 'email', value: 'new@x.com' }
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

otpSchema.index({ user: 1, purpose: 1 });
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL

module.exports = mongoose.model('Otp', otpSchema);
