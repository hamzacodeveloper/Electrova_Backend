// Records each coupon redemption (one per order) for usage limits + history.
const mongoose = require('mongoose');

const couponRedemptionSchema = new mongoose.Schema(
  {
    coupon: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Coupon',
      required: true,
    },
    code: {
      type: String,
      required: true,
      trim: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true,
    },
    orderId: {
      type: String,
      trim: true,
    },
    discount: {
      type: Number,
      default: 0,
    },
    currency: {
      type: String,
      enum: ['USD', 'PKR'],
      default: 'USD',
    },
    redeemedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

couponRedemptionSchema.index({ coupon: 1, user: 1 });
couponRedemptionSchema.index({ redeemedAt: -1 });

module.exports = mongoose.model('CouponRedemption', couponRedemptionSchema);
