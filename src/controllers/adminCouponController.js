// Admin coupon management controller
// Routes: /api/v1/admin/coupons

const asyncHandler = require('express-async-handler');
const Coupon = require('../models/Coupon');
const CouponRedemption = require('../models/CouponRedemption');
const {
  paginationFromQuery,
  sortFromQuery,
  escapeRegex,
  isNonEmptyString,
  isValidObjectId,
  parseDate,
} = require('../utils/validation');
const { validateCouponCreate, validateCouponUpdate } = require('../validators/couponValidator');
const { logAdminAction } = require('../utils/audit');

const ALLOWED_FIELDS = [
  'code',
  'description',
  'type',
  'value',
  'currency',
  'minOrderUsd',
  'maxDiscountUsd',
  'startDate',
  'endDate',
  'usageLimit',
  'perUserLimit',
  'active',
];

function pickAllowed(body) {
  return ALLOWED_FIELDS.reduce((accumulator, field) => {
    if (body[field] !== undefined) accumulator[field] = body[field];
    return accumulator;
  }, {});
}

function normalizeDates(payload) {
  ['startDate', 'endDate'].forEach((field) => {
    if (payload[field] !== undefined) {
      payload[field] = payload[field] ? parseDate(payload[field]) : null;
    }
  });
  if (payload.code) payload.code = payload.code.toUpperCase();
  return payload;
}

async function findCouponByRef(ref) {
  if (!isNonEmptyString(ref)) return null;
  if (isValidObjectId(ref)) {
    const byId = await Coupon.findById(ref);
    if (byId) return byId;
  }
  return Coupon.findOne({ code: String(ref).toUpperCase() });
}

const listCoupons = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginationFromQuery(req.query, { defaultLimit: 30 });
  const filter = {};

  if (isNonEmptyString(req.query.q)) {
    const regex = new RegExp(escapeRegex(req.query.q.trim()), 'i');
    filter.$or = [{ code: regex }, { description: regex }];
  }
  if (isNonEmptyString(req.query.type)) filter.type = req.query.type;
  if (req.query.active === 'true' || req.query.active === 'false') {
    filter.active = req.query.active === 'true';
  }

  const sort = sortFromQuery(req.query.sort, ['createdAt', 'usedCount', 'code', 'endDate'], { createdAt: -1 });

  const [coupons, total] = await Promise.all([
    Coupon.find(filter).sort(sort).skip(skip).limit(limit),
    Coupon.countDocuments(filter),
  ]);

  res.json({ status: 'success', count: coupons.length, total, page, limit, data: coupons });
});

const getCoupon = asyncHandler(async (req, res) => {
  const coupon = await findCouponByRef(req.params.id);
  if (!coupon) return res.status(404).json({ status: 'error', message: 'Coupon not found' });
  const redemptionCount = await CouponRedemption.countDocuments({ coupon: coupon._id });
  res.json({ status: 'success', data: { ...coupon.toObject(), redemptionCount } });
});

const createCoupon = asyncHandler(async (req, res) => {
  const errors = validateCouponCreate(req.body);
  if (errors.length) return res.status(400).json({ status: 'error', message: errors[0] });

  const payload = normalizeDates(pickAllowed(req.body));
  const existing = await Coupon.findOne({ code: payload.code }).select('_id');
  if (existing) return res.status(409).json({ status: 'error', message: 'A coupon with the same code already exists' });

  if (payload.type === 'freeShipping' && payload.value === undefined) payload.value = 0;

  const coupon = await Coupon.create(payload);

  await logAdminAction(req, {
    action: 'coupon.create',
    entity: 'Coupon',
    entityId: coupon._id,
    after: { code: coupon.code, type: coupon.type, value: coupon.value, active: coupon.active },
  });

  res.status(201).json({ status: 'success', data: coupon });
});

const updateCoupon = asyncHandler(async (req, res) => {
  const errors = validateCouponUpdate(req.body);
  if (errors.length) return res.status(400).json({ status: 'error', message: errors[0] });

  const coupon = await findCouponByRef(req.params.id);
  if (!coupon) return res.status(404).json({ status: 'error', message: 'Coupon not found' });

  const payload = normalizeDates(pickAllowed(req.body));

  if (payload.code && payload.code !== coupon.code) {
    const conflict = await Coupon.findOne({ code: payload.code, _id: { $ne: coupon._id } }).select('_id');
    if (conflict) return res.status(409).json({ status: 'error', message: 'A coupon with the same code already exists' });
  }
  if (payload.usageLimit !== undefined && payload.usageLimit > 0 && payload.usageLimit < coupon.usedCount) {
    return res.status(400).json({
      status: 'error',
      message: `usageLimit cannot be lower than the already-used count (${coupon.usedCount})`,
    });
  }

  const before = { code: coupon.code, type: coupon.type, value: coupon.value, active: coupon.active, usedCount: coupon.usedCount };
  Object.entries(payload).forEach(([key, value]) => {
    coupon[key] = value;
  });
  await coupon.save();

  await logAdminAction(req, {
    action: 'coupon.update',
    entity: 'Coupon',
    entityId: coupon._id,
    before,
    after: { code: coupon.code, type: coupon.type, value: coupon.value, active: coupon.active },
  });

  res.json({ status: 'success', data: coupon });
});

const deleteCoupon = asyncHandler(async (req, res) => {
  const coupon = await findCouponByRef(req.params.id);
  if (!coupon) return res.status(404).json({ status: 'error', message: 'Coupon not found' });

  const redemptions = await CouponRedemption.countDocuments({ coupon: coupon._id });

  if (req.query.hard === 'true') {
    if (redemptions > 0) {
      return res.status(409).json({
        status: 'error',
        message: 'Cannot permanently delete a coupon with redemptions. Archive it instead.',
      });
    }
    await Coupon.deleteOne({ _id: coupon._id });
  } else {
    coupon.active = false;
    await coupon.save();
  }

  await logAdminAction(req, {
    action: req.query.hard === 'true' ? 'coupon.delete' : 'coupon.archive',
    entity: 'Coupon',
    entityId: coupon._id,
    before: { code: coupon.code },
    meta: { redemptions },
  });

  res.json({ status: 'success', message: req.query.hard === 'true' ? 'Coupon deleted' : 'Coupon archived' });
});

const listRedemptions = asyncHandler(async (req, res) => {
  const coupon = await findCouponByRef(req.params.id);
  if (!coupon) return res.status(404).json({ status: 'error', message: 'Coupon not found' });

  const { page, limit, skip } = paginationFromQuery(req.query, { defaultLimit: 30 });
  const [redemptions, total] = await Promise.all([
    CouponRedemption.find({ coupon: coupon._id })
      .populate('user', 'name email')
      .sort({ redeemedAt: -1 })
      .skip(skip)
      .limit(limit),
    CouponRedemption.countDocuments({ coupon: coupon._id }),
  ]);

  res.json({ status: 'success', count: redemptions.length, total, page, limit, data: redemptions });
});

module.exports = {
  listCoupons,
  getCoupon,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  listRedemptions,
};
