// Validation rules for admin user management payloads.
const { isNonEmptyString } = require('../utils/validation');

const ROLES = ['user', 'admin'];
const STATUSES = ['active', 'inactive', 'suspended'];

function validateUserUpdate(body) {
  if (!body || Object.keys(body).length === 0) return ['No user fields provided'];
  const errors = [];
  if (body.name !== undefined && !isNonEmptyString(body.name)) {
    errors.push('Name cannot be empty');
  }
  if (body.name !== undefined && body.name.length > 100) {
    errors.push('Name must be less than 100 characters');
  }
  if (body.role !== undefined && !ROLES.includes(body.role)) {
    errors.push(`role must be one of: ${ROLES.join(', ')}`);
  }
  if (body.status !== undefined && !STATUSES.includes(body.status)) {
    errors.push(`status must be one of: ${STATUSES.join(', ')}`);
  }
  if (body.verified !== undefined && typeof body.verified !== 'boolean') {
    errors.push('verified must be a boolean');
  }
  return errors;
}

function validateUserDeactivate(body) {
  const errors = [];
  if (body.status !== undefined && !['inactive', 'suspended'].includes(body.status)) {
    errors.push('status must be inactive or suspended');
  }
  return errors;
}

module.exports = { ROLES, STATUSES, validateUserUpdate, validateUserDeactivate };
