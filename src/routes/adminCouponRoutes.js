// Admin coupon routes
const express = require('express');
const {
  listCoupons,
  getCoupon,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  listRedemptions,
} = require('../controllers/adminCouponController');
const { validate } = require('../middleware/validate');
const { validateCouponCreate, validateCouponUpdate } = require('../validators/couponValidator');

const router = express.Router();

router.route('/').get(listCoupons).post(validate(validateCouponCreate), createCoupon);
router.get('/:id/redemptions', listRedemptions);
router.route('/:id').get(getCoupon).put(validate(validateCouponUpdate), updateCoupon).delete(deleteCoupon);

module.exports = router;
