const router = require('express').Router();
const ctrl = require('../controllers/chat.controller');
const validate = require('../middlewares/validate');
const upload = require('../middlewares/upload');
const v = require('../validators/chat.validator');
const { authenticate } = require('../middlewares/auth');

router.use(authenticate);

router.get('/', validate(v.list), ctrl.list);
router.post('/group', validate(v.createGroup), ctrl.createGroup);

// Start a conversation with any user (subject to the one-message-until-accepted rule)
router.post('/direct/:userId/messages', upload, validate(v.sendToUser), ctrl.sendToUser);

router.get('/:chatId', validate(v.chatId), ctrl.get);
router.delete('/:chatId', validate(v.chatId), ctrl.remove);

router.get('/:chatId/messages', validate(v.messages), ctrl.messages);
router.post('/:chatId/messages', upload, validate(v.sendToChat), ctrl.sendToChat);
router.delete('/:chatId/messages/:messageId', validate(v.deleteMessage), ctrl.deleteMessage);

router.post('/:chatId/accept', validate(v.chatId), ctrl.accept);
router.post('/:chatId/reject', validate(v.chatId), ctrl.reject);
router.post('/:chatId/read', validate(v.chatId), ctrl.markRead);
router.post('/:chatId/clear', validate(v.chatId), ctrl.clear);
router.patch('/:chatId/preferences', validate(v.preferences), ctrl.preferences);

// Group management
router.patch('/:chatId/group', validate(v.updateGroup), ctrl.updateGroup);
router.post('/:chatId/members', validate(v.addMembers), ctrl.addMembers);
router.delete('/:chatId/members/:userId', validate(v.removeMember), ctrl.removeMember);
router.post('/:chatId/leave', validate(v.chatId), ctrl.leave);

module.exports = router;
