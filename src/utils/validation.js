// Shared validation helpers for the admin API.
// Pure functions so they can be unit-tested without a database.

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidSlug(value) {
  return typeof value === 'string' && SLUG_PATTERN.test(value);
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function toNumber(value) {
  if (value === '' || value === null || value === undefined) return NaN;
  const number = Number(value);
  return Number.isFinite(number) ? number : NaN;
}

function toBoolean(value, fallback = undefined) {
  if (value === true || value === 'true' || value === 1 || value === '1') return true;
  if (value === false || value === 'false' || value === 0 || value === '0') return false;
  return fallback;
}

function isValidObjectId(value) {
  return typeof value === 'string' && OBJECT_ID_PATTERN.test(value);
}

// Accept either an absolute http(s) URL or a root-relative path.
function isImageReference(value) {
  if (!isNonEmptyString(value)) return false;
  if (value.startsWith('/')) return !value.startsWith('//');
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol);
  } catch {
    return false;
  }
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function paginationFromQuery(query = {}, { defaultLimit = 20, maxLimit = 100 } = {}) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), maxLimit);
  return { page, limit, skip: (page - 1) * limit };
}

// Parse a "field:direction" sort string against an allowlist.
function sortFromQuery(value, allowedFields, fallback = { createdAt: -1 }) {
  if (typeof value !== 'string' || !value.includes(':')) return fallback;
  const [field, direction] = value.split(':');
  if (!allowedFields.includes(field)) return fallback;
  const dir = direction === 'asc' ? 1 : direction === 'desc' ? -1 : null;
  if (dir === null) return fallback;
  return { [field]: dir };
}

function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

module.exports = {
  SLUG_PATTERN,
  isPlainObject,
  isNonEmptyString,
  isValidSlug,
  slugify,
  toNumber,
  toBoolean,
  isValidObjectId,
  isImageReference,
  escapeRegex,
  paginationFromQuery,
  sortFromQuery,
  parseDate,
};
