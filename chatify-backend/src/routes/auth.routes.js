const router = require('express').Router();
const ctrl = require('../controllers/auth.controller');
const validate = require('../middlewares/validate');
const v = require('../validators/auth.validator');
const { authenticate } = require('../middlewares/auth');
const { authLimiter } = require('../middlewares/rateLimiter');

router.use(authLimiter);

router.post('/register', validate(v.register), ctrl.register);
router.post('/verify-otp', validate(v.verifyOtp), ctrl.verifyRegistration);
router.post('/resend-otp', validate(v.resendOtp), ctrl.resendOtp);
router.post('/login', validate(v.login), ctrl.login);
router.post('/refresh', validate(v.refresh), ctrl.refresh);
router.post('/logout', validate(v.refresh), ctrl.logout);
router.post('/logout-all', authenticate, ctrl.logoutAll);
router.post('/forgot-password', validate(v.forgotPassword), ctrl.forgotPassword);
router.post('/reset-password', validate(v.resetPassword), ctrl.resetPassword);

module.exports = router;
