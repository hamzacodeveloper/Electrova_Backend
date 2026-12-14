// Admin upload routes
const express = require('express');
const { upload, remove } = require('../controllers/adminUploadController');
const { uploadSingleImage } = require('../middleware/upload');

const router = express.Router();

router.post('/image', uploadSingleImage, upload);
router.delete('/image', remove);

module.exports = router;
