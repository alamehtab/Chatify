const fs = require('fs/promises');
const path = require('path');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { escapeRegex } = require('../utils/helpers');
const { emitToUsers } = require('../sockets');
const { upload } = require('../config/env');

const idOf = (v) => String(v && v._id ? v._id : v);
const memberOf = (chat, userId) => chat.members.find((m) => idOf(m.user) === String(userId));
const memberIds = (chat) => chat.members.map((m) => idOf(m.user));

// ---------------------------------------------------------------- formatting

const formatUser = (u) => (u && u.username ? { id: u._id, name: u.name, username: u.username } : { id: u });

function formatMessage(message) {
  const m = message.toObject ? message.toObject() : message;
  const deleted = !!m.isDeletedForEveryone;
  return {
    id: m._id,
    chatId: m.conversation,
    sender: formatUser(m.sender),
    type: m.type,
    text: deleted ? null : m.text,
    attachments: deleted
      ? []
      : m.attachments.map((a) => ({ name: a.originalName, mimeType: a.mimeType, size: a.size, url: a.url })),
    isDeleted: deleted,
    createdAt: m.createdAt,
  };
}

// Shapes a populated conversation from the point of view of `meId`.
function formatChat(chat, meId) {
  const me = memberOf(chat, meId);
  const lm = chat.lastMessage;
  const lastMessageVisible =
    lm && lm.createdAt && (!me.clearedAt || lm.createdAt > me.clearedAt) && !(lm.deletedFor || []).some((id) => String(id) === String(meId));

  const out = {
    id: chat._id,
    type: chat.type,
    status: chat.status,
    isRequest: chat.type === 'direct' && chat.status === 'pending' && idOf(chat.initiator) !== String(meId),
    unreadCount: me.unreadCount,
    isFavourite: me.isFavourite,
    isMuted: me.isMuted,
    lastMessageAt: chat.lastMessageAt,
    lastMessage: lastMessageVisible
      ? {
          id: lm._id,
          sender: idOf(lm.sender),
          type: lm.type,
          text: lm.isDeletedForEveryone ? null : lm.text,
          isDeleted: !!lm.isDeletedForEveryone,
          createdAt: lm.createdAt,
        }
      : null,
  };

  if (chat.type === 'group') {
    out.name = chat.name;
    out.membersCount = chat.members.length;
    out.members = chat.members.filter((m) => m.user).map((m) => ({ ...formatUser(m.user), role: m.role }));
  } else {
    const other = chat.members.find((m) => idOf(m.user) !== String(meId));
    out.name = other?.user?.name;
    out.user = other?.user ? { ...formatUser(other.user), lastSeen: other.user.lastSeen } : null;
  }
  return out;
}

const populateChat = (query) =>
  query
    .populate('members.user', 'name username lastSeen')
    .populate('lastMessage', 'sender type text createdAt isDeletedForEveryone deletedFor');

// ---------------------------------------------------------------- helpers

async function getChatForMember(chatId, userId) {
  const chat = await Conversation.findOne({ _id: chatId, 'members.user': userId });
  if (!chat) throw new AppError(404, 'Chat not found'); // 404 on purpose: do not reveal that the chat exists
  return chat;
}

function assertCanInteract(me, other) {
  if (other.blockedUsers.some((id) => String(id) === String(me._id))) throw new AppError(403, 'You cannot message this user');
  if (me.blockedUsers.some((id) => String(id) === String(other._id))) {
    throw new AppError(403, 'You have blocked this user. Unblock them to send messages');
  }
}

function assertGroupAdmin(chat, userId) {
  if (chat.type !== 'group') throw new AppError(400, 'This action is only available for group chats');
  if (memberOf(chat, userId).role !== 'admin') throw new AppError(403, 'Only group admins can do this');
}

async function removeFiles(attachments) {
  await Promise.allSettled(attachments.map((a) => fs.unlink(path.join(upload.dir, a.filename))));
}

// ---------------------------------------------------------------- listing

async function listChats({ userId, section, search, page, limit }) {
  const elem = { user: userId, isHidden: false };
  const and = [];

  switch (section) {
    case 'unread': elem.unreadCount = { $gt: 0 }; break;
    case 'favourites': elem.isFavourite = true; break;
    case 'muted': elem.isMuted = true; break;
    case 'groups': and.push({ type: 'group' }); break;
    case 'requests': and.push({ type: 'direct', status: 'pending', initiator: { $ne: userId } }); break;
    default: break;
  }
  // Message requests from unknown users only show up in the "requests" section until accepted.
  if (section !== 'requests') and.push({ $or: [{ status: 'accepted' }, { initiator: userId }] });

  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    const users = await User.find({ isVerified: true, _id: { $ne: userId }, $or: [{ username: rx }, { name: rx }] })
      .select('_id').limit(100).lean();
    and.push({ $or: [{ type: 'group', name: rx }, { type: 'direct', 'members.user': { $in: users.map((u) => u._id) } }] });
  }

  const filter = { members: { $elemMatch: elem }, ...(and.length && { $and: and }) };
  const [chats, total] = await Promise.all([
    populateChat(Conversation.find(filter).sort({ lastMessageAt: -1 }).skip((page - 1) * limit).limit(limit)),
    Conversation.countDocuments(filter),
  ]);

  return { chats: chats.map((c) => formatChat(c, userId)), pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

async function getChat(chatId, userId) {
  const chat = await populateChat(Conversation.findOne({ _id: chatId, 'members.user': userId }));
  if (!chat) throw new AppError(404, 'Chat not found');
  return formatChat(chat, userId);
}

async function getMessages({ chatId, userId, before, limit }) {
  const chat = await getChatForMember(chatId, userId);
  const me = memberOf(chat, userId);

  const createdAt = {};
  if (me.clearedAt) createdAt.$gt = me.clearedAt;
  if (before) createdAt.$lt = before;

  const filter = { conversation: chat._id, deletedFor: { $ne: userId }, ...(Object.keys(createdAt).length && { createdAt }) };
  const rows = await Message.find(filter).sort({ createdAt: -1 }).limit(limit + 1).populate('sender', 'name username');

  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  return {
    messages: page.reverse().map(formatMessage), // oldest -> newest
    hasMore,
    nextBefore: hasMore ? page[0].createdAt : null, // pass as ?before= to load older messages
  };
}

// ---------------------------------------------------------------- direct chats & messaging

async function findOrCreateDirectChat(me, targetId) {
  if (String(me._id) === String(targetId)) throw new AppError(400, 'You cannot message yourself');

  const target = await User.findOne({ _id: targetId, isVerified: true });
  if (!target) throw new AppError(404, 'User not found');
  assertCanInteract(me, target);

  const directKey = [String(me._id), String(target._id)].sort().join(':');
  let chat = await Conversation.findOne({ directKey });
  if (!chat) {
    try {
      chat = await Conversation.create({
        type: 'direct',
        directKey,
        status: 'pending', // first contact is a "message request" until the recipient accepts
        initiator: me._id,
        members: [{ user: me._id }, { user: target._id }],
      });
    } catch (err) {
      if (err.code !== 11000) throw err;
      chat = await Conversation.findOne({ directKey }); // created concurrently by the other side
    }
  }
  return chat;
}

async function sendMessage({ sender, chat, text, attachments = [] }) {
  if (!text && !attachments.length) throw new AppError(400, 'A message needs text or at least one file');
  if (!memberOf(chat, sender._id)) throw new AppError(404, 'Chat not found');

  let claimedRequestSlot = false;
  let acceptedNow = false;

  if (chat.type === 'direct') {
    const otherId = chat.members.find((m) => idOf(m.user) !== String(sender._id)).user;
    const other = await User.findById(otherId).select('blockedUsers');
    if (!other) throw new AppError(404, 'User not found');
    assertCanInteract(sender, other);

    if (chat.status !== 'accepted') {
      if (idOf(chat.initiator) === String(sender._id)) {
        // The initiator may send exactly ONE message until the recipient accepts.
        if (chat.status === 'rejected') throw new AppError(403, 'Your message request was declined');
        const claimed = await Conversation.findOneAndUpdate({ _id: chat._id, requestMessageSent: false }, { requestMessageSent: true });
        if (!claimed) throw new AppError(403, 'You can send only one message until the recipient accepts your request');
        claimedRequestSlot = true;
      } else {
        // The recipient replying counts as accepting the request.
        await Conversation.updateOne({ _id: chat._id }, { status: 'accepted' });
        chat.status = 'accepted';
        acceptedNow = true;
      }
    }
  }

  let message;
  try {
    message = await Message.create({
      conversation: chat._id,
      sender: sender._id,
      text: text || '',
      attachments,
      type: !attachments.length ? 'text' : attachments.every((a) => a.mimeType.startsWith('image/')) ? 'image' : 'file',
    });
  } catch (err) {
    if (claimedRequestSlot) await Conversation.updateOne({ _id: chat._id }, { requestMessageSent: false });
    throw err;
  }

  // Receivers: +1 unread and the chat becomes visible again. Sender: chat becomes visible again.
  await Conversation.updateOne(
    { _id: chat._id },
    {
      $set: { lastMessage: message._id, lastMessageAt: message.createdAt, 'members.$[o].isHidden': false },
      $inc: { 'members.$[o].unreadCount': 1 },
    },
    { arrayFilters: [{ 'o.user': { $ne: sender._id } }] }
  );
  await Conversation.updateOne({ _id: chat._id, 'members.user': sender._id }, { $set: { 'members.$.isHidden': false } });

  await message.populate('sender', 'name username');
  const formatted = formatMessage(message);
  emitToUsers(memberIds(chat), 'message:new', { chatId: chat._id, message: formatted });
  if (acceptedNow) emitToUsers([chat.initiator], 'chat:accepted', { chatId: chat._id });
  return formatted;
}

async function respondToRequest(chatId, userId, accept) {
  const chat = await getChatForMember(chatId, userId);
  const isRecipient = chat.type === 'direct' && idOf(chat.initiator) !== String(userId);
  if (!isRecipient || chat.status !== 'pending') throw new AppError(400, 'There is no pending message request to respond to');

  if (accept) {
    chat.status = 'accepted';
    await chat.save();
    emitToUsers(memberIds(chat), 'chat:accepted', { chatId: chat._id });
  } else {
    chat.status = 'rejected';
    memberOf(chat, userId).isHidden = true;
    await chat.save();
  }
  return { status: chat.status };
}

// ---------------------------------------------------------------- per-user chat actions

const updateMine = (chatId, userId, set) =>
  Conversation.updateOne({ _id: chatId, 'members.user': userId }, { $set: Object.fromEntries(Object.entries(set).map(([k, v]) => [`members.$.${k}`, v])) });

async function markRead(chatId, userId) {
  const chat = await getChatForMember(chatId, userId);
  await updateMine(chat._id, userId, { unreadCount: 0 });
  emitToUsers(memberIds(chat), 'messages:read', { chatId: chat._id, userId });
}

async function setPreferences(chatId, userId, prefs) {
  const chat = await getChatForMember(chatId, userId);
  const set = {};
  if (prefs.isFavourite !== undefined) set.isFavourite = prefs.isFavourite;
  if (prefs.isMuted !== undefined) set.isMuted = prefs.isMuted;
  await updateMine(chat._id, userId, set);
  return set;
}

// "Clear chat": removes the history for this user only; the chat stays in the list.
async function clearChat(chatId, userId) {
  const chat = await getChatForMember(chatId, userId);
  await updateMine(chat._id, userId, { clearedAt: new Date(), unreadCount: 0 });
}

// "Delete chat": clears history and hides the chat for this user. It reappears when a new message arrives.
async function deleteChat(chatId, userId) {
  const chat = await getChatForMember(chatId, userId);
  await updateMine(chat._id, userId, { clearedAt: new Date(), unreadCount: 0, isHidden: true });
}

async function deleteMessage({ chatId, messageId, userId, forEveryone }) {
  const chat = await getChatForMember(chatId, userId);
  const message = await Message.findOne({ _id: messageId, conversation: chat._id });
  if (!message) throw new AppError(404, 'Message not found');

  if (!forEveryone) {
    await Message.updateOne({ _id: message._id }, { $addToSet: { deletedFor: userId } });
    return;
  }
  if (String(message.sender) !== String(userId)) throw new AppError(403, 'You can only delete your own messages for everyone');

  await removeFiles(message.attachments);
  message.isDeletedForEveryone = true;
  message.text = '';
  message.attachments = [];
  await message.save();
  emitToUsers(memberIds(chat), 'message:deleted', { chatId: chat._id, messageId: message._id });
}

// ---------------------------------------------------------------- groups

async function validMembers(creator, ids) {
  const blocked = creator.blockedUsers.map(String);
  const users = await User.find({
    _id: { $in: ids.filter((id) => !blocked.includes(id)) },
    isVerified: true,
    blockedUsers: { $ne: creator._id },
  }).select('_id');
  if (users.length !== ids.length) throw new AppError(400, 'One or more users do not exist or cannot be added');
  return users;
}

async function createGroup(creator, { name, memberIds: ids }) {
  const unique = [...new Set(ids.map(String))].filter((id) => id !== String(creator._id));
  if (!unique.length) throw new AppError(400, 'Add at least one other member');
  const users = await validMembers(creator, unique);

  const chat = await Conversation.create({
    type: 'group',
    name,
    createdBy: creator._id,
    members: [{ user: creator._id, role: 'admin' }, ...users.map((u) => ({ user: u._id }))],
  });
  emitToUsers(memberIds(chat), 'chat:updated', { chatId: chat._id });
  return getChat(chat._id, creator._id);
}

async function renameGroup(chatId, user, name) {
  const chat = await getChatForMember(chatId, user._id);
  assertGroupAdmin(chat, user._id);
  chat.name = name;
  await chat.save();
  emitToUsers(memberIds(chat), 'chat:updated', { chatId: chat._id });
  return getChat(chat._id, user._id);
}

async function addMembers(chatId, user, ids) {
  const chat = await getChatForMember(chatId, user._id);
  assertGroupAdmin(chat, user._id);

  const existing = new Set(memberIds(chat));
  const fresh = [...new Set(ids.map(String))].filter((id) => !existing.has(id));
  if (!fresh.length) throw new AppError(400, 'All these users are already in the group');

  const users = await validMembers(user, fresh);
  // New members only see messages sent after they joined.
  const now = new Date();
  chat.members.push(...users.map((u) => ({ user: u._id, clearedAt: now })));
  await chat.save();
  emitToUsers(memberIds(chat), 'chat:updated', { chatId: chat._id });
  return getChat(chat._id, user._id);
}

async function removeMember(chatId, user, targetId) {
  const chat = await getChatForMember(chatId, user._id);
  assertGroupAdmin(chat, user._id);
  if (String(targetId) === String(user._id)) throw new AppError(400, 'Use the leave endpoint to leave the group');
  if (!memberOf(chat, targetId)) throw new AppError(404, 'That user is not in the group');

  const before = memberIds(chat);
  chat.members = chat.members.filter((m) => idOf(m.user) !== String(targetId));
  await chat.save();
  emitToUsers(before, 'chat:updated', { chatId: chat._id });
}

async function leaveGroup(chatId, user) {
  const chat = await getChatForMember(chatId, user._id);
  if (chat.type !== 'group') throw new AppError(400, 'Only group chats can be left');

  const before = memberIds(chat);
  chat.members = chat.members.filter((m) => idOf(m.user) !== String(user._id));

  if (!chat.members.length) {
    const messages = await Message.find({ conversation: chat._id, 'attachments.0': { $exists: true } }).select('attachments');
    await removeFiles(messages.flatMap((m) => m.attachments));
    await Message.deleteMany({ conversation: chat._id });
    await chat.deleteOne();
  } else {
    if (!chat.members.some((m) => m.role === 'admin')) chat.members[0].role = 'admin'; // never leave a group without an admin
    await chat.save();
  }
  emitToUsers(before, 'chat:updated', { chatId: chat._id });
}

module.exports = {
  listChats, getChat, getMessages, findOrCreateDirectChat, sendMessage, respondToRequest,
  markRead, setPreferences, clearChat, deleteChat, deleteMessage,
  createGroup, renameGroup, addMembers, removeMember, leaveGroup,
  getChatForMember, memberOf,
};
