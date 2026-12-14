// Unit tests for coupon discount math (no database required).

const { computeDiscount } = require('./couponService');

describe('couponService.computeDiscount', () => {
  test('percentage discount in USD', () => {
    expect(computeDiscount({ type: 'percentage', value: 10, maxDiscountUsd: null }, { subtotal: 100, currency: 'USD' })).toEqual({
      discount: 10,
      freeShipping: false,
    });
  });

  test('percentage discount in PKR', () => {
    const result = computeDiscount(
      { type: 'percentage', value: 10, maxDiscountUsd: null },
      { subtotal: 28000, currency: 'PKR', exchangeRate: 280 }
    );
    expect(result.discount).toBe(2800);
  });

  test('percentage respects maxDiscountUsd cap (converted)', () => {
    const result = computeDiscount(
      { type: 'percentage', value: 20, maxDiscountUsd: 10 },
      { subtotal: 28000, currency: 'PKR', exchangeRate: 280 }
    );
    expect(result.discount).toBe(2800); // 20% = 5600, cap 10 USD * 280 = 2800
  });

  test('fixed discount converts coupon currency to order currency', () => {
    expect(
      computeDiscount({ type: 'fixed', value: 500, currency: 'PKR' }, { subtotal: 100, currency: 'USD', exchangeRate: 280 })
    ).toEqual({ discount: 1.79, freeShipping: false });
    expect(
      computeDiscount({ type: 'fixed', value: 5, currency: 'USD' }, { subtotal: 1400, currency: 'PKR', exchangeRate: 280 })
    ).toEqual({ discount: 1400, freeShipping: false });
  });

  test('fixed discount never exceeds subtotal', () => {
    const result = computeDiscount({ type: 'fixed', value: 1000, currency: 'USD' }, { subtotal: 5, currency: 'USD' });
    expect(result.discount).toBe(5);
  });

  test('free shipping discounts exactly the shipping cost', () => {
    expect(computeDiscount({ type: 'freeShipping', value: 0 }, { subtotal: 100, shipping: 150, currency: 'PKR' })).toEqual({
      discount: 150,
      freeShipping: true,
    });
  });

  test('missing coupon yields zero discount', () => {
    expect(computeDiscount(null, { subtotal: 100 })).toEqual({ discount: 0, freeShipping: false });
  });
});
