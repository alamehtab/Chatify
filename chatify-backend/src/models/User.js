const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, lowercase: true, trim: true },
    username: { type: String, required: true, lowercase: true, trim: true, minlength: 3, maxlength: 30 },
    phone: { type: String, required: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    isVerified: { type: Boolean, default: false },
    blockedUsers: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    lastSeen: { type: Date, default: null },
  },
  { timestamps: true }
);

// Uniqueness only applies to verified accounts, so an abandoned sign-up never blocks a username/email/phone.
const verified = { unique: true, partialFilterExpression: { isVerified: true } };
userSchema.index({ email: 1 }, verified);
userSchema.index({ username: 1 }, verified);
userSchema.index({ phone: 1 }, verified);
// Unverified accounts are cleaned up automatically after 24h.
userSchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400, partialFilterExpression: { isVerified: false } });

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    delete ret.password;
    delete ret.blockedUsers;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
