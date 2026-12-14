// Coupon validation + redemption service.
// Discounts are computed in the order currency; limits are stored in canonical USD.

const Coupon = require('../models/Coupon');
const CouponRedemption = require('../models/CouponRedemption');
const currencyService = require('./currencyService');
const ErrorResponse = require('../utils/errorResponse');

function round2(value) {
  return Math.round(value * 100) / 100;
}

function convert(amount, from, to, rate) {
  if (!amount || from === to) return round2(Number(amount) || 0);
  const exchangeRate = rate || currencyService.getExchangeRate();
  if (from === 'USD' && to === 'PKR') return round2(amount * exchangeRate);
  if (from === 'PKR' && to === 'USD') return round2(amount / exchangeRate);
  return currencyService.convertCurrency(amount, from, to).amount;
}

/**
 * Pure discount calculation.
 * @param {object} coupon Coupon document/POJO
 * @param {object} ctx { subtotal, shipping, currency, exchangeRate }
 * @returns {{discount:number, freeShipping:boolean}}
 */
function computeDiscount(coupon, { subtotal, shipping = 0, currency = 'USD', exchangeRate }) {
  const rate = exchangeRate || currencyService.getExchangeRate();
  if (!coupon) return { discount: 0, freeShipping: false };

  if (coupon.type === 'freeShipping') {
    return { discount: round2(shipping), freeShipping: true };
  }

  if (coupon.type === 'percentage') {
    let discount = (Number(subtotal) * Number(coupon.value)) / 100;
    if (coupon.maxDiscountUsd !== null && coupon.maxDiscountUsd !== undefined) {
      const cap = convert(coupon.maxDiscountUsd, 'USD', currency, rate);
      discount = Math.min(discount, cap);
    }
    return { discount: round2(Math.max(discount, 0)), freeShipping: false };
  }

  if (coupon.type === 'fixed') {
    const amount = convert(Number(coupon.value) || 0, coupon.currency || 'USD', currency, rate);
    return { discount: round2(Math.min(amount, Number(subtotal) || amount)), freeShipping: false };
  }

  return { discount: 0, freeShipping: false };
}

/**
 * Validate a coupon code against the cart context.
 * @returns {Promise<object>} { valid, message, discount, coupon, couponType, freeShipping }
 */
async function validateCoupon(code, { subtotal = 0, shipping = 0, currency = 'USD', userId = null } = {}) {
  if (!code || typeof code !== 'string') {
    return { valid: false, message: 'No coupon code provided', discount: 0 };
  }

  const normalized = code.trim().toUpperCase();
  const coupon = await Coupon.findOne({ code: normalized });

  if (!coupon || !coupon.active) {
    return { valid: false, message: 'Invalid coupon code', discount: 0 };
  }
  if (!coupon.isWithinWindow()) {
    return { valid: false, message: `Coupon ${normalized} is not currently active`, discount: 0 };
  }
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, message: 'Coupon usage limit reached', discount: 0 };
  }
  if (userId && coupon.perUserLimit > 0) {
    const used = await CouponRedemption.countDocuments({ coupon: coupon._id, user: userId });
    if (used >= coupon.perUserLimit) {
      return { valid: false, message: 'You have already used this coupon', discount: 0 };
    }
  }

  const exchangeRate = currencyService.getExchangeRate();
  const minOrder = convert(coupon.minOrderUsd, 'USD', currency, exchangeRate);
  if (Number(subtotal) < minOrder) {
    return {
      valid: false,
      message: `Minimum order value of ${minOrder} ${currency} required for coupon ${normalized}`,
      discount: 0,
    };
  }

  const { discount, freeShipping } = computeDiscount(coupon, { subtotal, shipping, currency, exchangeRate });

  return {
    valid: true,
    message: 'Coupon applied successfully',
    discount,
    couponCode: normalized,
    couponType: coupon.type,
    freeShipping,
    coupon,
  };
}

/**
 * Atomically consume a coupon for an order and record the redemption.
 * Throws if the coupon is no longer redeemable.
 */
async function consumeCoupon(coupon, { order, user = null, discount = 0, currency = 'USD' } = {}) {
  const filter = { _id: coupon._id, active: true };
  if (coupon.usageLimit > 0) filter.usedCount = { $lt: coupon.usageLimit };

  if (coupon.perUserLimit > 0 && user) {
    const used = await CouponRedemption.countDocuments({ coupon: coupon._id, user });
    if (used >= coupon.perUserLimit) {
      throw new ErrorResponse('You have already used this coupon', 409);
    }
  }

  const updated = await Coupon.findOneAndUpdate(filter, { $inc: { usedCount: 1 } }, { new: true });
  if (!updated) {
    throw new ErrorResponse('Coupon is no longer available', 409);
  }

  try {
    return await CouponRedemption.create({
      coupon: coupon._id,
      code: coupon.code,
      user: user || null,
      order: order._id,
      orderId: order.orderId,
      discount,
      currency,
    });
  } catch (error) {
    // Keep counters consistent if redemption could not be recorded.
    await Coupon.updateOne({ _id: coupon._id }, { $inc: { usedCount: -1 } }).catch(() => {});
    throw error;
  }
}

module.exports = { computeDiscount, validateCoupon, consumeCoupon };
