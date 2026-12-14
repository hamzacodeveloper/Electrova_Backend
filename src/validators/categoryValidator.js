// Validation rules for admin category payloads.
const { isNonEmptyString, isValidSlug, isImageReference, toNumber } = require('../utils/validation');

function validateCategoryCreate(body) {
  const errors = [];
  if (!isNonEmptyString(body.name)) errors.push('Category name is required');
  if (!isNonEmptyString(body.slug)) {
    errors.push('Category slug is required');
  } else if (!isValidSlug(body.slug)) {
    errors.push('Category slug may only contain lowercase letters, numbers and hyphens');
  }
  if (body.image !== undefined && !isImageReference(body.image)) {
    errors.push('image must be a valid URL or root-relative path');
  }
  if (body.order !== undefined) {
    const order = toNumber(body.order);
    if (!Number.isInteger(order)) errors.push('order must be an integer');
  }
  return errors;
}

function validateCategoryUpdate(body) {
  if (!body || Object.keys(body).length === 0) return ['No category fields provided'];
  const errors = [];
  if (body.name !== undefined && !isNonEmptyString(body.name)) {
    errors.push('Category name cannot be empty');
  }
  if (body.slug !== undefined && !isValidSlug(body.slug)) {
    errors.push('Category slug may only contain lowercase letters, numbers and hyphens');
  }
  if (body.image !== undefined && !isImageReference(body.image)) {
    errors.push('image must be a valid URL or root-relative path');
  }
  if (body.order !== undefined) {
    const order = toNumber(body.order);
    if (!Number.isInteger(order)) errors.push('order must be an integer');
  }
  return errors;
}

module.exports = { validateCategoryCreate, validateCategoryUpdate };
