// Multer upload middleware (memory storage; Cloudinary handles persistence).
const multer = require('multer');
const ErrorResponse = require('../utils/errorResponse');

const MAX_UPLOAD_BYTES = parseInt(process.env.MAX_UPLOAD_BYTES, 10) || 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter(req, file, callback) {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return callback(new ErrorResponse(`Unsupported file type: ${file.mimetype}`, 400));
    }
    return callback(null, true);
  },
});

function uploadSingleImage(req, res, next) {
  upload.single('image')(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      const message = error.code === 'LIMIT_FILE_SIZE' ? `Image exceeds the ${MAX_UPLOAD_BYTES} byte limit` : error.message;
      return next(new ErrorResponse(message, 400));
    }
    return next(error);
  });
}

module.exports = { uploadSingleImage, MAX_UPLOAD_BYTES, ALLOWED_MIME_TYPES };
