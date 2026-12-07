// Coupon routes for /api/v1/coupons
const express = require('express');
const asyncHandler = require('express-async-handler');
const router = express.Router();
const currencyService = require('../services/currencyService');

// @desc    Validate a coupon code against an optional cart total
// @route   GET /api/v1/coupons/validate?code=...&total=...
// @access  Public
router.get(
  '/validate',
  asyncHandler(async (req, res) => {
    const code = req.query.code;
    const total = Number(req.query.total) || 0;

    const result = currencyService.validateCoupon(code, {
      totalPrice: total,
      shipping: 0,
    });

    res.status(200).json({
      status: 'success',
      data: {
        valid: result.valid,
        message: result.message,
        discount: result.discount || 0,
        freeShipping: result.couponType === 'freeShipping',
        couponCode: code,
      },
    });
  })
);

module.exports = router;
