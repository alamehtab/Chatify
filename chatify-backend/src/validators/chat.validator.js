const { z } = require('zod');
const { objectId, idParam } = require('./common');

const text = z.string().trim().max(4000).optional();

module.exports = {
  list: {
    query: z.object({
      section: z.enum(['all', 'unread', 'favourites', 'groups', 'muted', 'requests']).default('all'),
      search: z.string().trim().max(50).optional(),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(50).default(20),
    }),
  },
  chatId: { params: idParam('chatId') },
  sendToUser: { params: idParam('userId'), body: z.object({ text }) },
  sendToChat: { params: idParam('chatId'), body: z.object({ text }) },
  messages: {
    params: idParam('chatId'),
    query: z.object({
      before: z.coerce.date().optional(),
      limit: z.coerce.number().int().min(1).max(100).default(30),
    }),
  },
  deleteMessage: {
    params: z.object({ chatId: objectId, messageId: objectId }),
    query: z.object({
      forEveryone: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
    }),
  },
  preferences: {
    params: idParam('chatId'),
    body: z
      .object({ isFavourite: z.boolean().optional(), isMuted: z.boolean().optional() })
      .refine((b) => b.isFavourite !== undefined || b.isMuted !== undefined, 'Provide isFavourite and/or isMuted'),
  },
  createGroup: {
    body: z.object({
      name: z.string().trim().min(1, 'Group name is required').max(60),
      memberIds: z.array(objectId).min(1, 'Add at least one member').max(100),
    }),
  },
  updateGroup: { params: idParam('chatId'), body: z.object({ name: z.string().trim().min(1).max(60) }) },
  addMembers: { params: idParam('chatId'), body: z.object({ memberIds: z.array(objectId).min(1).max(100) }) },
  removeMember: { params: z.object({ chatId: objectId, userId: objectId }) },
};
