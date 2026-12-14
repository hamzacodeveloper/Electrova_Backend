// Validation rules for admin brand payloads.
const { isNonEmptyString, isValidSlug, isImageReference } = require('../utils/validation');

function validateBrandCreate(body) {
  const errors = [];
  if (!isNonEmptyString(body.name)) errors.push('Brand name is required');
  if (!isNonEmptyString(body.slug)) {
    errors.push('Brand slug is required');
  } else if (!isValidSlug(body.slug)) {
    errors.push('Brand slug may only contain lowercase letters, numbers and hyphens');
  }
  if (body.logo !== undefined && !isImageReference(body.logo)) {
    errors.push('logo must be a valid URL or root-relative path');
  }
  return errors;
}

function validateBrandUpdate(body) {
  if (!body || Object.keys(body).length === 0) return ['No brand fields provided'];
  const errors = [];
  if (body.name !== undefined && !isNonEmptyString(body.name)) {
    errors.push('Brand name cannot be empty');
  }
  if (body.slug !== undefined && !isValidSlug(body.slug)) {
    errors.push('Brand slug may only contain lowercase letters, numbers and hyphens');
  }
  if (body.logo !== undefined && !isImageReference(body.logo)) {
    errors.push('logo must be a valid URL or root-relative path');
  }
  return errors;
}

module.exports = { validateBrandCreate, validateBrandUpdate };
