const router = require('express').Router();
const ctrl = require('../controllers/user.controller');
const validate = require('../middlewares/validate');
const v = require('../validators/user.validator');
const { authenticate, authorize } = require('../middlewares/auth');
const { authLimiter } = require('../middlewares/rateLimiter');

router.use(authenticate);

router.get('/', authorize('admin'), validate(v.adminList), ctrl.adminList);
router.get('/search', validate(v.search), ctrl.searchUsers);
router.get('/blocked', ctrl.listBlocked);
router.post('/:userId/block', validate(v.userIdParam), ctrl.blockUser);
router.delete('/:userId/block', validate(v.userIdParam), ctrl.unblockUser);

router.get('/me', ctrl.getMe);
router.patch('/me', validate(v.updateProfile), ctrl.updateProfile);
router.patch('/me/password', authLimiter, validate(v.changePassword), ctrl.changePassword);
router.post('/me/change/request', validate(v.requestChange), ctrl.requestChange);
router.post('/me/change/confirm', authLimiter, validate(v.confirmChange), ctrl.confirmChange);

module.exports = router;
