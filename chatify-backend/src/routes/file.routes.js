const router = require('express').Router();
const { getFile } = require('../controllers/file.controller');
const { authenticate } = require('../middlewares/auth');

router.get('/:filename', authenticate, getFile);

module.exports = router;
