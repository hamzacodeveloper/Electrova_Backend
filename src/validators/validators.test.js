// Unit tests for admin payload validators (no database required).

const { validateProductCreate, validateProductUpdate, validateStockAdjust } = require('./productValidator');
const { validateCategoryCreate, validateCategoryUpdate } = require('./categoryValidator');
const { validateBrandCreate, validateBrandUpdate } = require('./brandValidator');
const { validateBannerCreate, validateBannerUpdate, validateBannerReorder } = require('./bannerValidator');
const { validateUserUpdate, validateUserDeactivate } = require('./userValidator');
const { validateCouponCreate, validateCouponUpdate } = require('./couponValidator');

describe('productValidator', () => {
  test('accepts a complete, valid product', () => {
    expect(
      validateProductCreate({
        title: 'iPhone 15',
        slug: 'iphone-15',
        price: 999,
        category: 'smart-phones',
        stock: 5,
        image: '/images/iphone.png',
      })
    ).toEqual([]);
  });

  test('rejects missing required fields', () => {
    const errors = validateProductCreate({});
    expect(errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining('title'),
        expect.stringContaining('slug'),
        expect.stringContaining('price'),
        expect.stringContaining('category'),
      ])
    );
  });

  test('rejects invalid slug, negative price, fractional stock', () => {
    const errors = validateProductCreate({
      title: 'Bad',
      slug: 'Bad Slug',
      price: -1,
      category: 'x',
      stock: 1.5,
    });
    expect(errors.join(' ')).toMatch(/slug/i);
    expect(errors.join(' ')).toMatch(/price/i);
    expect(errors.join(' ')).toMatch(/stock/i);
  });

  test('update allows partial payload and rejects empty payload', () => {
    expect(validateProductUpdate({ price: 10 })).toEqual([]);
    expect(validateProductUpdate({})).toHaveLength(1);
  });

  test('adjustStock requires a non-zero integer delta', () => {
    expect(validateStockAdjust({ delta: 5 })).toEqual([]);
    expect(validateStockAdjust({ delta: 0 }).length).toBe(1);
    expect(validateStockAdjust({ delta: 1.5 }).length).toBe(1);
    expect(validateStockAdjust({ delta: -3 })).toEqual([]);
  });
});

describe('categoryValidator', () => {
  test('accepts valid category and rejects bad slug', () => {
    expect(validateCategoryCreate({ name: 'Phones', slug: 'phones' })).toEqual([]);
    expect(validateCategoryCreate({ name: 'Phones', slug: 'Phones' }).length).toBe(1);
  });

  test('update rejects empty payload', () => {
    expect(validateCategoryUpdate({})).toHaveLength(1);
  });
});

describe('brandValidator', () => {
  test('accepts valid brand and rejects bad logo', () => {
    expect(validateBrandCreate({ name: 'Apple', slug: 'apple', logo: '/a.svg' })).toEqual([]);
    expect(validateBrandCreate({ name: 'Apple', slug: 'apple', logo: 'ftp://x' }).length).toBe(1);
  });

  test('update rejects empty payload', () => {
    expect(validateBrandUpdate({})).toHaveLength(1);
  });
});

describe('bannerValidator', () => {
  test('accepts a valid banner', () => {
    expect(validateBannerCreate({ title: 'Sale', image: '/banner.png', order: 1 })).toEqual([]);
  });

  test('rejects missing image and bad date ordering', () => {
    expect(validateBannerCreate({ title: 'Sale' }).length).toBeGreaterThan(0);
    const errors = validateBannerCreate({
      title: 'Sale',
      image: '/banner.png',
      startDate: '2025-02-01',
      endDate: '2025-01-01',
    });
    expect(errors.join(' ')).toMatch(/before endDate/i);
  });

  test('reorder requires a non-empty items array', () => {
    expect(validateBannerReorder({ items: [] }).length).toBe(1);
    expect(
      validateBannerReorder({ items: [{ id: 'abc', order: 1 }, { id: 'def', order: 2 }] })
    ).toEqual([]);
    expect(validateBannerReorder({ items: [{ id: 'abc', order: 'x' }] }).length).toBe(1);
  });

  test('update rejects empty payload', () => {
    expect(validateBannerUpdate({})).toHaveLength(1);
  });
});

describe('userValidator', () => {
  test('rejects unknown role/status and non-boolean verified', () => {
    expect(validateUserUpdate({ role: 'owner' }).length).toBe(1);
    expect(validateUserUpdate({ status: 'deleted' }).length).toBe(1);
    expect(validateUserUpdate({ verified: 'yes' }).length).toBe(1);
  });

  test('accepts valid partial update', () => {
    expect(validateUserUpdate({ name: 'New Name', role: 'admin', status: 'active' })).toEqual([]);
  });

  test('deactivate only allows inactive or suspended', () => {
    expect(validateUserDeactivate({ status: 'active' }).length).toBe(1);
    expect(validateUserDeactivate({ status: 'suspended' })).toEqual([]);
    expect(validateUserDeactivate({})).toEqual([]);
  });
});

describe('couponValidator', () => {
  test('accepts a valid percentage coupon', () => {
    expect(validateCouponCreate({ code: 'WELCOME10', type: 'percentage', value: 10 })).toEqual([]);
  });

  test('rejects a bad code and unknown type', () => {
    expect(validateCouponCreate({ code: 'a', type: 'percentage', value: 10 }).length).toBeGreaterThan(0);
    expect(validateCouponCreate({ code: 'VALID', type: 'bogus', value: 10 }).length).toBeGreaterThan(0);
  });

  test('rejects percentage over 100 and negative limits', () => {
    expect(validateCouponCreate({ code: 'BIG', type: 'percentage', value: 150 }).join(' ')).toMatch(/between 0 and 100/);
    expect(validateCouponCreate({ code: 'NEG', type: 'fixed', value: 5, usageLimit: -1 }).join(' ')).toMatch(/usageLimit/);
  });

  test('rejects endDate before startDate', () => {
    const errors = validateCouponCreate({
      code: 'DATE',
      type: 'fixed',
      value: 5,
      startDate: '2025-02-01',
      endDate: '2025-01-01',
    });
    expect(errors.join(' ')).toMatch(/startDate must be before endDate/);
  });

  test('update rejects empty payload', () => {
    expect(validateCouponUpdate({})).toHaveLength(1);
  });
});
