// Admin image upload controller
const asyncHandler = require('express-async-handler');
const { uploadImage, deleteImage } = require('../config/cloudinary');
const { logAdminAction } = require('../utils/audit');

// @desc    Upload an image to Cloudinary
// @route   POST /api/v1/admin/uploads/image
// @access  Admin (multipart field: image)
const upload = asyncHandler(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ status: 'error', message: 'No image file provided (field name: image)' });
  }

  const folder = typeof req.body.folder === 'string' && req.body.folder.trim()
    ? `electrova/${req.body.folder.trim().replace(/[^a-z0-9-]/gi, '').toLowerCase()}`
    : 'electrova/products';

  const result = await uploadImage(req.file.buffer, { folder });

  await logAdminAction(req, {
    action: 'upload.create',
    entity: 'Upload',
    entityId: result.publicId,
    after: { url: result.url, bytes: result.bytes, folder },
  });

  res.status(201).json({ status: 'success', data: result });
});

// @desc    Delete an uploaded image
// @route   DELETE /api/v1/admin/uploads/image
// @access  Admin (body/query: publicId)
const remove = asyncHandler(async (req, res) => {
  const publicId = req.body.publicId || req.query.publicId;
  const result = await deleteImage(publicId);

  await logAdminAction(req, {
    action: 'upload.delete',
    entity: 'Upload',
    entityId: publicId,
    meta: { result },
  });

  res.json({ status: 'success', message: 'Image deleted', data: { publicId, result } });
});

module.exports = { upload, remove };
