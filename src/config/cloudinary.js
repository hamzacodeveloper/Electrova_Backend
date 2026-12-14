// Cloudinary upload configuration.
// Uploads require CLOUDINARY_* env vars; without them the feature returns 503.

const cloudinary = require('cloudinary').v2;
const ErrorResponse = require('../utils/errorResponse');

const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;

const configured = Boolean(CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET);

if (configured) {
  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });
}

function isConfigured() {
  return configured;
}

function ensureConfigured() {
  if (!configured) {
    throw new ErrorResponse('Image uploads are not configured on this server', 503);
  }
}

/**
 * Upload an in-memory image buffer to Cloudinary.
 * @returns {Promise<{url:string, publicId:string, format:string, width:number, height:number, bytes:number}>}
 */
async function uploadImage(buffer, { folder = 'electrova/products' } = {}) {
  ensureConfigured();
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ErrorResponse('No image data received', 400);
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
      },
      (error, result) => {
        if (error || !result) {
          return reject(new ErrorResponse('Image upload failed', 502));
        }
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
          format: result.format,
          width: result.width,
          height: result.height,
          bytes: result.bytes,
        });
      }
    );
    stream.end(buffer);
  });
}

async function deleteImage(publicId) {
  ensureConfigured();
  if (typeof publicId !== 'string' || !publicId.trim()) {
    throw new ErrorResponse('publicId is required', 400);
  }

  const result = await cloudinary.uploader.destroy(publicId.trim(), { resource_type: 'image', invalidate: true });
  if (result.result !== 'ok' && result.result !== 'not found') {
    throw new ErrorResponse('Image deletion failed', 502);
  }
  return result.result;
}

module.exports = { isConfigured, uploadImage, deleteImage };
