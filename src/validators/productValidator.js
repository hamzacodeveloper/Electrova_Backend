// Validation rules for admin product payloads.
const {
  isNonEmptyString,
  isValidSlug,
  isImageReference,
  toNumber,
} = require('../utils/validation');

const CREATE_FIELDS = [
  'id',
  'slug',
  'title',
  'description',
  'price',
  'originalPrice',
  'discountPercentage',
  'brand',
  'category',
  'subCategory',
  'highlights',
  'image',
  'images',
  'stock',
  'sku',
  'specifications',
  'isNew',
  'isBestSeller',
  'rating',
  'reviewCount',
  'active',
];

function validateCommon(body, { requireRequired }) {
  const errors = [];

  if (requireRequired || body.title !== undefined) {
    if (!isNonEmptyString(body.title)) errors.push('Product title is required');
  }

  if (requireRequired || body.slug !== undefined) {
    if (!isNonEmptyString(body.slug)) {
      errors.push('Product slug is required');
    } else if (!isValidSlug(body.slug)) {
      errors.push('Product slug may only contain lowercase letters, numbers and hyphens');
    }
  }

  if (requireRequired || body.price !== undefined) {
    const price = toNumber(body.price);
    if (!Number.isFinite(price) || price < 0) {
      errors.push('Product price must be a non-negative number');
    }
  }

  if (requireRequired || body.category !== undefined) {
    if (!isNonEmptyString(body.category)) errors.push('Product category is required');
  }

  if (body.originalPrice !== undefined) {
    const original = toNumber(body.originalPrice);
    if (!Number.isFinite(original) || original < 0) {
      errors.push('originalPrice must be a non-negative number');
    }
  }

  if (body.stock !== undefined) {
    const stock = toNumber(body.stock);
    if (!Number.isInteger(stock) || stock < 0) {
      errors.push('stock must be a non-negative integer');
    }
  }

  if (body.discountPercentage !== undefined) {
    const discount = toNumber(body.discountPercentage);
    if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
      errors.push('discountPercentage must be between 0 and 100');
    }
  }

  if (body.rating !== undefined && body.rating !== null) {
    const rating = toNumber(body.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      errors.push('rating must be between 1 and 5');
    }
  }

  if (body.image !== undefined && !isImageReference(body.image)) {
    errors.push('image must be a valid URL or root-relative path');
  }

  if (body.images !== undefined) {
    if (!Array.isArray(body.images) || body.images.some((item) => !isImageReference(item))) {
      errors.push('images must be an array of valid URLs or root-relative paths');
    }
  }

  if (body.highlights !== undefined) {
    if (!Array.isArray(body.highlights) || body.highlights.some((item) => !isNonEmptyString(item))) {
      errors.push('highlights must be an array of non-empty strings');
    }
  }

  if (body.specifications !== undefined && body.specifications !== null) {
    if (typeof body.specifications !== 'object' || Array.isArray(body.specifications)) {
      errors.push('specifications must be an object');
    }
  }

  return errors;
}

function validateProductCreate(body) {
  return validateCommon(body, { requireRequired: true });
}

function validateProductUpdate(body) {
  if (!body || Object.keys(body).length === 0) return ['No product fields provided'];
  return validateCommon(body, { requireRequired: false });
}

function validateStockAdjust(body) {
  const errors = [];
  const delta = toNumber(body.delta);
  if (!Number.isInteger(delta) || delta === 0) {
    errors.push('delta must be a non-zero integer');
  }
  return errors;
}

module.exports = {
  CREATE_FIELDS,
  validateProductCreate,
  validateProductUpdate,
  validateStockAdjust,
};
