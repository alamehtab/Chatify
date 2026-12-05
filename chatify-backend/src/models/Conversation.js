const mongoose = require('mongoose');

const { Schema } = mongoose;

// Per-user state inside a conversation (unread count, favourite, mute, clear/delete markers).
const memberSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['admin', 'member'], default: 'member' },
    unreadCount: { type: Number, default: 0 },
    isFavourite: { type: Boolean, default: false },
    isMuted: { type: Boolean, default: false },
    clearedAt: { type: Date, default: null }, // messages before this are hidden for this user
    isHidden: { type: Boolean, default: false }, // "deleted" chat; reappears on the next message
  },
  { _id: false }
);

const conversationSchema = new Schema(
  {
    type: { type: String, enum: ['direct', 'group'], required: true },
    members: { type: [memberSchema], default: [] },

    // direct chats
    directKey: { type: String }, // "<smallerId>:<largerId>" guarantees one chat per pair
    status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'accepted' },
    initiator: { type: Schema.Types.ObjectId, ref: 'User' },
    requestMessageSent: { type: Boolean, default: false }, // the single allowed message before acceptance

    // group chats
    name: { type: String, trim: true, maxlength: 60 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },

    lastMessage: { type: Schema.Types.ObjectId, ref: 'Message' },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

conversationSchema.index({ directKey: 1 }, { unique: true, partialFilterExpression: { directKey: { $type: 'string' } } });
conversationSchema.index({ 'members.user': 1, lastMessageAt: -1 });

module.exports = mongoose.model('Conversation', conversationSchema);
