// Coupon routes for /api/v1/coupons
const express = require('express');
const asyncHandler = require('express-async-handler');
const router = express.Router();
const couponService = require('../services/couponService');
const currencyService = require('../services/currencyService');
const { optionalAuth } = require('../middleware/auth');

// @desc    Validate a coupon code against an optional cart subtotal
// @route   GET /api/v1/coupons/validate?code=...&total=...&currency=...&shipping=...
// @access  Public (auth optional for per-user limits)
router.get(
  '/validate',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const code = req.query.code;
    const subtotal = Number(req.query.total || req.query.subtotal) || 0;
    const shipping = Number(req.query.shipping) || 0;
    const currency = String(req.query.currency || currencyService.getDefaultCurrency()).toUpperCase();

    if (!currencyService.isSupportedCurrency(currency)) {
      return res.status(400).json({ status: 'error', message: `Unsupported currency: ${currency}` });
    }

    const result = await couponService.validateCoupon(code, {
      subtotal,
      shipping,
      currency,
      userId: req.user ? req.user._id : null,
    });

    res.status(200).json({
      status: 'success',
      data: {
        valid: result.valid,
        message: result.message,
        discount: result.discount || 0,
        freeShipping: Boolean(result.freeShipping),
        couponCode: result.valid ? result.couponCode : code,
        couponType: result.couponType,
      },
    });
  })
);

module.exports = router;
