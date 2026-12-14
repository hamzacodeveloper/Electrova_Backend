// Validation rules for admin coupon payloads.
const { isNonEmptyString, toNumber, parseDate } = require('../utils/validation');

const TYPES = ['percentage', 'fixed', 'freeShipping'];
const CURRENCIES = ['USD', 'PKR'];
const CODE_PATTERN = /^[A-Z0-9_-]{3,32}$/;

function validateCode(code) {
  return typeof code === 'string' && CODE_PATTERN.test(code.toUpperCase());
}

function validateCommon(body, { requireRequired }) {
  const errors = [];

  if (requireRequired || body.code !== undefined) {
    if (!isNonEmptyString(body.code)) {
      errors.push('Coupon code is required');
    } else if (!validateCode(body.code)) {
      errors.push('Coupon code must be 3-32 characters (letters, numbers, hyphen, underscore)');
    }
  }

  if (requireRequired || body.type !== undefined) {
    if (!TYPES.includes(body.type)) errors.push(`type must be one of: ${TYPES.join(', ')}`);
  }

  if (body.value !== undefined) {
    const value = toNumber(body.value);
    if (!Number.isFinite(value) || value < 0) errors.push('value must be a non-negative number');
  }

  if (body.type === 'percentage' && body.value !== undefined) {
    const value = toNumber(body.value);
    if (Number.isFinite(value) && value > 100) errors.push('percentage value must be between 0 and 100');
  }

  if (body.currency !== undefined && !CURRENCIES.includes(body.currency)) {
    errors.push(`currency must be one of: ${CURRENCIES.join(', ')}`);
  }

  ['minOrderUsd', 'maxDiscountUsd'].forEach((field) => {
    if (body[field] !== undefined && body[field] !== null) {
      const value = toNumber(body[field]);
      if (!Number.isFinite(value) || value < 0) errors.push(`${field} must be a non-negative number`);
    }
  });

  ['usageLimit', 'perUserLimit'].forEach((field) => {
    if (body[field] !== undefined) {
      const value = toNumber(body[field]);
      if (!Number.isInteger(value) || value < 0) errors.push(`${field} must be a non-negative integer`);
    }
  });

  if (body.startDate !== undefined && body.startDate !== null && !parseDate(body.startDate)) {
    errors.push('startDate is not a valid date');
  }
  if (body.endDate !== undefined && body.endDate !== null && !parseDate(body.endDate)) {
    errors.push('endDate is not a valid date');
  }
  if (body.startDate && body.endDate && parseDate(body.startDate) && parseDate(body.endDate)) {
    if (parseDate(body.startDate) > parseDate(body.endDate)) {
      errors.push('startDate must be before endDate');
    }
  }

  return errors;
}

function validateCouponCreate(body) {
  return validateCommon(body, { requireRequired: true });
}

function validateCouponUpdate(body) {
  if (!body || Object.keys(body).length === 0) return ['No coupon fields provided'];
  return validateCommon(body, { requireRequired: false });
}

module.exports = { TYPES, CURRENCIES, validateCouponCreate, validateCouponUpdate };
