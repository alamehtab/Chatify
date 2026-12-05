const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const AppError = require('../utils/AppError');
const { upload: cfg } = require('../config/env');

fs.mkdirSync(cfg.dir, { recursive: true });

const ALLOWED_MIME = new Set([
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'application/pdf', 'text/plain', 'application/zip',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'audio/mpeg', 'audio/ogg', 'audio/wav', 'video/mp4', 'video/webm',
]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, cfg.dir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 10);
    cb(null, `${crypto.randomUUID()}${ext}`); // random name: never trust the client's file name
  },
});

const uploader = multer({
  storage,
  limits: { fileSize: cfg.maxFileSizeMb * 1024 * 1024, files: cfg.maxFiles },
  fileFilter: (req, file, cb) =>
    ALLOWED_MIME.has(file.mimetype) ? cb(null, true) : cb(new AppError(400, `File type not allowed: ${file.mimetype}`)),
});

// Accepts up to MAX_FILES_PER_MESSAGE files in the multipart field "files".
module.exports = uploader.array('files', cfg.maxFiles);
