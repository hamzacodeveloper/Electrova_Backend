// Unit tests for shared admin validation helpers (no database required).

const {
  isValidSlug,
  slugify,
  isImageReference,
  escapeRegex,
  paginationFromQuery,
  sortFromQuery,
  isValidObjectId,
  toBoolean,
  parseDate,
} = require('./validation');

describe('validation helpers', () => {
  test('isValidSlug enforces lowercase kebab-case', () => {
    expect(isValidSlug('smart-phones')).toBe(true);
    expect(isValidSlug('Smart-Phones')).toBe(false);
    expect(isValidSlug('smart_phones')).toBe(false);
    expect(isValidSlug('-leading')).toBe(false);
    expect(isValidSlug('')).toBe(false);
  });

  test('slugify normalizes free text', () => {
    expect(slugify('  Apple iPhone 15 Pro!  ')).toBe('apple-iphone-15-pro');
    expect(slugify('a--b__c')).toBe('a-b-c');
  });

  test('isImageReference accepts urls and root-relative paths only', () => {
    expect(isImageReference('https://cdn.example.com/a.png')).toBe(true);
    expect(isImageReference('/images/a.png')).toBe(true);
    expect(isImageReference('//evil.example.com/a.png')).toBe(false);
    expect(isImageReference('javascript:alert(1)')).toBe(false);
    expect(isImageReference('images/a.png')).toBe(false);
  });

  test('escapeRegex neutralizes regex metacharacters', () => {
    expect(escapeRegex('a.b*c')).toBe('a\\.b\\*c');
    expect(new RegExp(escapeRegex('a+b')).test('a+b')).toBe(true);
  });

  test('paginationFromQuery clamps and defaults', () => {
    expect(paginationFromQuery({})).toEqual({ page: 1, limit: 20, skip: 0 });
    expect(paginationFromQuery({ page: '3', limit: '500' })).toEqual({ page: 3, limit: 100, skip: 200 });
    expect(paginationFromQuery({ page: '-2', limit: '0' })).toEqual({ page: 1, limit: 20, skip: 0 });
  });

  test('sortFromQuery only accepts allowlisted fields', () => {
    expect(sortFromQuery('price:asc', ['price', 'title'])).toEqual({ price: 1 });
    expect(sortFromQuery('createdAt:desc', ['price'])).toEqual({ createdAt: -1 });
    expect(sortFromQuery('price:sideways', ['price'])).toEqual({ createdAt: -1 });
    expect(sortFromQuery(undefined, ['price'])).toEqual({ createdAt: -1 });
  });

  test('isValidObjectId accepts only 24-char hex', () => {
    expect(isValidObjectId('507f1f77bcf86cd799439011')).toBe(true);
    expect(isValidObjectId('not-an-id')).toBe(false);
    expect(isValidObjectId('507f1f77bcf86cd79943901')).toBe(false);
  });

  test('toBoolean coerces common truthy/falsy values', () => {
    expect(toBoolean('true')).toBe(true);
    expect(toBoolean('0')).toBe(false);
    expect(toBoolean('nope', 'fallback')).toBe('fallback');
  });

  test('parseDate returns null for invalid input', () => {
    expect(parseDate('2025-01-01')).toBeInstanceOf(Date);
    expect(parseDate('not-a-date')).toBeNull();
    expect(parseDate('')).toBeNull();
  });
});
