// Admin banner management controller
// Routes: /api/v1/admin/banners

const asyncHandler = require('express-async-handler');
const Banner = require('../models/Banner');
const { isValidObjectId } = require('../utils/validation');
const {
  validateBannerCreate,
  validateBannerUpdate,
  validateBannerReorder,
} = require('../validators/bannerValidator');
const { logAdminAction } = require('../utils/audit');

const ALLOWED_FIELDS = [
  'order',
  'title',
  'subtitle',
  'ctaText',
  'ctaLink',
  'image',
  'ctaTarget',
  'isActive',
  'startDate',
  'endDate',
];

function pickAllowed(body) {
  const payload = ALLOWED_FIELDS.reduce((accumulator, field) => {
    if (body[field] !== undefined) accumulator[field] = body[field];
    return accumulator;
  }, {});
  if (body.active !== undefined && payload.isActive === undefined) {
    payload.isActive = body.active;
  }
  return payload;
}

const listBanners = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.active === 'true' || req.query.active === 'false') {
    filter.isActive = req.query.active === 'true';
  }
  const banners = await Banner.find(filter).sort({ order: 1, createdAt: 1 });
  res.json({ status: 'success', count: banners.length, data: banners });
});

const getBanner = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', message: 'Banner not found' });
  }
  const banner = await Banner.findById(req.params.id);
  if (!banner) return res.status(404).json({ status: 'error', message: 'Banner not found' });
  res.json({ status: 'success', data: banner });
});

const createBanner = asyncHandler(async (req, res) => {
  const errors = validateBannerCreate(req.body);
  if (errors.length) return res.status(400).json({ status: 'error', message: errors[0] });

  const payload = pickAllowed(req.body);
  if (payload.order === undefined) {
    const last = await Banner.findOne().sort({ order: -1 }).select('order');
    payload.order = last ? last.order + 1 : 0;
  }

  const banner = await Banner.create(payload);

  await logAdminAction(req, {
    action: 'banner.create',
    entity: 'Banner',
    entityId: banner._id,
    after: { title: banner.title, order: banner.order, isActive: banner.isActive },
  });

  res.status(201).json({ status: 'success', data: banner });
});

const updateBanner = asyncHandler(async (req, res) => {
  const errors = validateBannerUpdate(req.body);
  if (errors.length) return res.status(400).json({ status: 'error', message: errors[0] });

  if (!isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', message: 'Banner not found' });
  }
  const banner = await Banner.findById(req.params.id);
  if (!banner) return res.status(404).json({ status: 'error', message: 'Banner not found' });

  const payload = pickAllowed(req.body);
  const before = { title: banner.title, order: banner.order, isActive: banner.isActive };

  Object.entries(payload).forEach(([key, value]) => {
    banner[key] = value;
  });
  banner.updatedAt = new Date();
  await banner.save();

  await logAdminAction(req, {
    action: 'banner.update',
    entity: 'Banner',
    entityId: banner._id,
    before,
    after: { title: banner.title, order: banner.order, isActive: banner.isActive },
  });

  res.json({ status: 'success', data: banner });
});

const deleteBanner = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', message: 'Banner not found' });
  }
  const banner = await Banner.findById(req.params.id);
  if (!banner) return res.status(404).json({ status: 'error', message: 'Banner not found' });

  await Banner.deleteOne({ _id: banner._id });

  await logAdminAction(req, {
    action: 'banner.delete',
    entity: 'Banner',
    entityId: banner._id,
    before: { title: banner.title, order: banner.order },
  });

  res.json({ status: 'success', message: 'Banner deleted' });
});

const reorderBanners = asyncHandler(async (req, res) => {
  const errors = validateBannerReorder(req.body);
  if (errors.length) return res.status(400).json({ status: 'error', message: errors[0] });

  const items = req.body.items.map((item) => ({
    id: String(item.id),
    order: Number(item.order),
  }));

  const invalid = items.find((item) => !isValidObjectId(item.id));
  if (invalid) {
    return res.status(400).json({ status: 'error', message: `Invalid banner id: ${invalid.id}` });
  }

  const ids = items.map((item) => item.id);
  const count = await Banner.countDocuments({ _id: { $in: ids } });
  if (count !== ids.length) {
    return res.status(404).json({ status: 'error', message: 'One or more banners were not found' });
  }

  await Banner.bulkWrite(
    items.map((item) => ({
      updateOne: { filter: { _id: item.id }, update: { $set: { order: item.order, updatedAt: new Date() } } },
    }))
  );

  const banners = await Banner.find({ _id: { $in: ids } }).sort({ order: 1 });

  await logAdminAction(req, {
    action: 'banner.reorder',
    entity: 'Banner',
    after: banners.map((banner) => ({ id: String(banner._id), order: banner.order })),
  });

  res.json({ status: 'success', count: banners.length, data: banners });
});

module.exports = {
  listBanners,
  getBanner,
  createBanner,
  updateBanner,
  deleteBanner,
  reorderBanners,
};
