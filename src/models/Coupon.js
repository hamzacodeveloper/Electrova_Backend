// Coupon definitions. Discount values are stored canonically; fixed-amount
// coupons carry a currency and are converted at validation time.
const mongoose = require('mongoose');

const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Coupon code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    type: {
      type: String,
      enum: ['percentage', 'fixed', 'freeShipping'],
      required: [true, 'Coupon type is required'],
    },
    value: {
      type: Number,
      default: 0,
      min: [0, 'Coupon value must be non-negative'],
    },
    currency: {
      type: String,
      enum: ['USD', 'PKR'],
      default: 'USD',
    },
    // Minimum order subtotal (canonical USD).
    minOrderUsd: {
      type: Number,
      default: 0,
      min: [0, 'Minimum order must be non-negative'],
    },
    // Optional cap for percentage coupons (canonical USD).
    maxDiscountUsd: {
      type: Number,
      default: null,
      min: [0, 'Maximum discount must be non-negative'],
    },
    startDate: Date,
    endDate: Date,
    // 0 means unlimited.
    usageLimit: {
      type: Number,
      default: 0,
      min: [0, 'Usage limit must be non-negative'],
    },
    perUserLimit: {
      type: Number,
      default: 0,
      min: [0, 'Per-user limit must be non-negative'],
    },
    usedCount: {
      type: Number,
      default: 0,
      min: [0, 'Used count must be non-negative'],
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

couponSchema.index({ active: 1, startDate: 1, endDate: 1 });

couponSchema.methods.isWithinWindow = function (at = new Date()) {
  if (this.startDate && this.startDate > at) return false;
  if (this.endDate && this.endDate < at) return false;
  return true;
};

module.exports = mongoose.model('Coupon', couponSchema);
