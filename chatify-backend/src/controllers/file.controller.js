const path = require('path');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const Message = require('../models/Message');
const Conversation = require('../models/Conversation');
const { upload } = require('../config/env');

// GET /files/:filename -> only members of the chat the file was sent in can download it.
exports.getFile = asyncHandler(async (req, res) => {
  const { filename } = req.params;
  if (!/^[a-f0-9-]{36}(\.[a-z0-9]{1,10})?$/.test(filename)) throw new AppError(400, 'Invalid file name');

  const message = await Message.findOne({ 'attachments.filename': filename, isDeletedForEveryone: false }).select('conversation attachments deletedFor');
  const isMember = message && (await Conversation.exists({ _id: message.conversation, 'members.user': req.user._id }));
  if (!isMember) throw new AppError(404, 'File not found');

  const attachment = message.attachments.find((a) => a.filename === filename);
  res.setHeader('Content-Type', attachment.mimeType);
  res.setHeader('Content-Disposition', `${attachment.mimeType.startsWith('image/') ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(attachment.originalName)}`);
  res.sendFile(path.join(upload.dir, filename), (err) => err && !res.headersSent && res.status(404).json({ success: false, message: 'File not found' }));
});
