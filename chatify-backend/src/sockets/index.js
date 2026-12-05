const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const User = require('../models/User');
const Conversation = require('../models/Conversation');
const { jwt: jwtConfig, clientOrigin } = require('../config/env');

let io = null;
const room = (userId) => `user:${userId}`;

// Real-time layer. Clients connect with: io(url, { auth: { token: '<accessToken>' } })
function initSockets(httpServer) {
  io = new Server(httpServer, { cors: { origin: clientOrigin } });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const payload = jwt.verify(token, jwtConfig.accessSecret);
      const user = await User.findById(payload.sub).select('_id isVerified');
      if (!user || !user.isVerified) throw new Error('unauthorized');
      socket.userId = String(user._id);
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(room(socket.userId)); // one room per user: works for multiple devices

    // Typing indicator: client emits "typing" { chatId, isTyping }
    socket.on('typing', async ({ chatId, isTyping } = {}) => {
      if (typeof chatId !== 'string' || !/^[a-f\d]{24}$/i.test(chatId)) return;
      const chat = await Conversation.findOne({ _id: chatId, 'members.user': socket.userId }).select('members.user').lean();
      if (!chat) return;
      chat.members
        .map((m) => String(m.user))
        .filter((id) => id !== socket.userId)
        .forEach((id) => io.to(room(id)).emit('typing', { chatId, userId: socket.userId, isTyping: !!isTyping }));
    });

    socket.on('disconnect', () => {
      User.updateOne({ _id: socket.userId }, { lastSeen: new Date() }).catch(() => {});
    });
  });

  return io;
}

// Emits an event to every device of the given users (no-op if sockets are not initialised).
function emitToUsers(userIds, event, payload) {
  if (!io) return;
  [...new Set(userIds.map(String))].forEach((id) => io.to(room(id)).emit(event, payload));
}

module.exports = { initSockets, emitToUsers };
