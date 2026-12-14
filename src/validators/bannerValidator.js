// Validation rules for admin banner payloads.
const { isNonEmptyString, isImageReference, toNumber, parseDate } = require('../utils/validation');

const CTA_TARGETS = ['_self', '_blank'];

function validateBannerCreate(body) {
  const errors = [];
  if (!isNonEmptyString(body.title)) errors.push('Banner title is required');
  if (!isNonEmptyString(body.image) || !isImageReference(body.image)) {
    errors.push('Banner image must be a valid URL or root-relative path');
  }
  if (body.order !== undefined) {
    const order = toNumber(body.order);
    if (!Number.isInteger(order)) errors.push('order must be an integer');
  }
  if (body.ctaTarget !== undefined && !CTA_TARGETS.includes(body.ctaTarget)) {
    errors.push('ctaTarget must be _self or _blank');
  }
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

function validateBannerUpdate(body) {
  if (!body || Object.keys(body).length === 0) return ['No banner fields provided'];
  const errors = [];
  if (body.title !== undefined && !isNonEmptyString(body.title)) {
    errors.push('Banner title cannot be empty');
  }
  if (body.image !== undefined && !isImageReference(body.image)) {
    errors.push('Banner image must be a valid URL or root-relative path');
  }
  if (body.order !== undefined) {
    const order = toNumber(body.order);
    if (!Number.isInteger(order)) errors.push('order must be an integer');
  }
  if (body.ctaTarget !== undefined && !CTA_TARGETS.includes(body.ctaTarget)) {
    errors.push('ctaTarget must be _self or _blank');
  }
  if (body.startDate !== undefined && body.startDate !== null && !parseDate(body.startDate)) {
    errors.push('startDate is not a valid date');
  }
  if (body.endDate !== undefined && body.endDate !== null && !parseDate(body.endDate)) {
    errors.push('endDate is not a valid date');
  }
  return errors;
}

function validateBannerReorder(body) {
  const errors = [];
  if (!Array.isArray(body.items) || body.items.length === 0) {
    errors.push('items must be a non-empty array of { id, order }');
    return errors;
  }
  body.items.forEach((item, index) => {
    if (!item || typeof item !== 'object') {
      errors.push(`items[${index}] must be an object`);
      return;
    }
    if (!isNonEmptyString(item.id)) errors.push(`items[${index}].id is required`);
    if (!Number.isInteger(toNumber(item.order))) {
      errors.push(`items[${index}].order must be an integer`);
    }
  });
  return errors;
}

module.exports = { CTA_TARGETS, validateBannerCreate, validateBannerUpdate, validateBannerReorder };
