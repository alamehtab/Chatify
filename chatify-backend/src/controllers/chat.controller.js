const fs = require('fs/promises');
const asyncHandler = require('../utils/asyncHandler');
const chatService = require('../services/chat.service');

const toAttachments = (files = []) =>
  files.map((f) => ({
    filename: f.filename,
    originalName: f.originalname.slice(0, 255),
    mimeType: f.mimetype,
    size: f.size,
    url: `/api/files/${f.filename}`,
  }));

// If sending fails (blocked, not accepted yet, ...), uploaded files must not stay on disk.
const discardUploads = (files = []) => Promise.allSettled(files.map((f) => fs.unlink(f.path)));

const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });

exports.list = asyncHandler(async (req, res) => {
  ok(res, await chatService.listChats({ userId: req.user._id, ...req.query }));
});

exports.get = asyncHandler(async (req, res) => ok(res, { chat: await chatService.getChat(req.params.chatId, req.user._id) }));

exports.messages = asyncHandler(async (req, res) => {
  ok(res, await chatService.getMessages({ chatId: req.params.chatId, userId: req.user._id, ...req.query }));
});

// POST /chats/direct/:userId/messages  -> starts a chat with a user (or continues it) and sends a message
exports.sendToUser = asyncHandler(async (req, res) => {
  try {
    const chat = await chatService.findOrCreateDirectChat(req.user, req.params.userId);
    const message = await chatService.sendMessage({ sender: req.user, chat, text: req.body.text, attachments: toAttachments(req.files) });
    ok(res, { chatId: chat._id, message }, 201);
  } catch (err) {
    await discardUploads(req.files);
    throw err;
  }
});

// POST /chats/:chatId/messages
exports.sendToChat = asyncHandler(async (req, res) => {
  try {
    const chat = await chatService.getChatForMember(req.params.chatId, req.user._id);
    const message = await chatService.sendMessage({ sender: req.user, chat, text: req.body.text, attachments: toAttachments(req.files) });
    ok(res, { chatId: chat._id, message }, 201);
  } catch (err) {
    await discardUploads(req.files);
    throw err;
  }
});

exports.deleteMessage = asyncHandler(async (req, res) => {
  await chatService.deleteMessage({ ...req.params, userId: req.user._id, forEveryone: req.query.forEveryone });
  res.json({ success: true, message: 'Message deleted' });
});

exports.accept = asyncHandler(async (req, res) => ok(res, await chatService.respondToRequest(req.params.chatId, req.user._id, true)));
exports.reject = asyncHandler(async (req, res) => ok(res, await chatService.respondToRequest(req.params.chatId, req.user._id, false)));

exports.markRead = asyncHandler(async (req, res) => {
  await chatService.markRead(req.params.chatId, req.user._id);
  res.json({ success: true, message: 'Marked as read' });
});

exports.preferences = asyncHandler(async (req, res) => ok(res, await chatService.setPreferences(req.params.chatId, req.user._id, req.body)));

exports.clear = asyncHandler(async (req, res) => {
  await chatService.clearChat(req.params.chatId, req.user._id);
  res.json({ success: true, message: 'Chat cleared' });
});

exports.remove = asyncHandler(async (req, res) => {
  await chatService.deleteChat(req.params.chatId, req.user._id);
  res.json({ success: true, message: 'Chat deleted' });
});

// ---- groups
exports.createGroup = asyncHandler(async (req, res) => ok(res, { chat: await chatService.createGroup(req.user, req.body) }, 201));
exports.updateGroup = asyncHandler(async (req, res) => ok(res, { chat: await chatService.renameGroup(req.params.chatId, req.user, req.body.name) }));
exports.addMembers = asyncHandler(async (req, res) => ok(res, { chat: await chatService.addMembers(req.params.chatId, req.user, req.body.memberIds) }));
exports.removeMember = asyncHandler(async (req, res) => {
  await chatService.removeMember(req.params.chatId, req.user, req.params.userId);
  res.json({ success: true, message: 'Member removed' });
});
exports.leave = asyncHandler(async (req, res) => {
  await chatService.leaveGroup(req.params.chatId, req.user);
  res.json({ success: true, message: 'You left the group' });
});
