// Admin brand management controller
// Routes: /api/v1/admin/brands

const asyncHandler = require('express-async-handler');
const Brand = require('../models/Brand');
const Product = require('../models/Product');
const { isNonEmptyString, isValidObjectId } = require('../utils/validation');
const { validateBrandCreate, validateBrandUpdate } = require('../validators/brandValidator');
const { logAdminAction } = require('../utils/audit');

const ALLOWED_FIELDS = ['slug', 'name', 'logo', 'description', 'active'];

function pickAllowed(body) {
  return ALLOWED_FIELDS.reduce((accumulator, field) => {
    if (body[field] !== undefined) accumulator[field] = body[field];
    return accumulator;
  }, {});
}

async function findBrandByRef(ref) {
  if (!isNonEmptyString(ref)) return null;
  if (isValidObjectId(ref)) {
    const byObjectId = await Brand.findById(ref);
    if (byObjectId) return byObjectId;
  }
  return Brand.findOne({ slug: String(ref) });
}

const listBrands = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.active === 'true' || req.query.active === 'false') {
    filter.active = req.query.active === 'true';
  }

  const brands = await Brand.find(filter).sort({ name: 1 });
  const counts = await Product.aggregate([
    { $match: { brand: { $in: brands.map((brand) => brand.name) } } },
    { $group: { _id: '$brand', count: { $sum: 1 } } },
  ]);
  const countByBrand = counts.reduce((accumulator, entry) => {
    accumulator[entry._id] = entry.count;
    return accumulator;
  }, {});

  const data = brands.map((brand) => ({
    ...brand.toObject(),
    productCount: countByBrand[brand.name] || 0,
  }));

  res.json({ status: 'success', count: data.length, data });
});

const getBrand = asyncHandler(async (req, res) => {
  const brand = await findBrandByRef(req.params.id);
  if (!brand) return res.status(404).json({ status: 'error', message: 'Brand not found' });
  const productCount = await Product.countDocuments({ brand: brand.name });
  res.json({ status: 'success', data: { ...brand.toObject(), productCount } });
});

const createBrand = asyncHandler(async (req, res) => {
  const errors = validateBrandCreate(req.body);
  if (errors.length) return res.status(400).json({ status: 'error', message: errors[0] });

  const payload = pickAllowed(req.body);
  payload.slug = payload.slug.toLowerCase();
  payload.active = payload.active !== undefined ? payload.active : true;

  const [slugExists, nameExists] = await Promise.all([
    Brand.findOne({ slug: payload.slug }).select('_id'),
    Brand.findOne({ name: payload.name }).select('_id'),
  ]);
  if (slugExists) return res.status(409).json({ status: 'error', message: 'A brand with the same slug already exists' });
  if (nameExists) return res.status(409).json({ status: 'error', message: 'A brand with the same name already exists' });

  const brand = await Brand.create(payload);

  await logAdminAction(req, {
    action: 'brand.create',
    entity: 'Brand',
    entityId: brand._id,
    after: { slug: brand.slug, name: brand.name },
  });

  res.status(201).json({ status: 'success', data: brand });
});

const updateBrand = asyncHandler(async (req, res) => {
  const errors = validateBrandUpdate(req.body);
  if (errors.length) return res.status(400).json({ status: 'error', message: errors[0] });

  const brand = await findBrandByRef(req.params.id);
  if (!brand) return res.status(404).json({ status: 'error', message: 'Brand not found' });

  const payload = pickAllowed(req.body);
  if (payload.slug) payload.slug = payload.slug.toLowerCase();

  if (payload.slug && payload.slug !== brand.slug) {
    const conflict = await Brand.findOne({ slug: payload.slug, _id: { $ne: brand._id } }).select('_id');
    if (conflict) return res.status(409).json({ status: 'error', message: 'A brand with the same slug already exists' });
  }
  if (payload.name && payload.name !== brand.name) {
    const conflict = await Brand.findOne({ name: payload.name, _id: { $ne: brand._id } }).select('_id');
    if (conflict) return res.status(409).json({ status: 'error', message: 'A brand with the same name already exists' });
  }

  const before = { slug: brand.slug, name: brand.name, active: brand.active };
  Object.entries(payload).forEach(([key, value]) => {
    brand[key] = value;
  });
  brand.updatedAt = new Date();
  await brand.save();

  await logAdminAction(req, {
    action: 'brand.update',
    entity: 'Brand',
    entityId: brand._id,
    before,
    after: { slug: brand.slug, name: brand.name, active: brand.active },
  });

  res.json({ status: 'success', data: brand });
});

const deleteBrand = asyncHandler(async (req, res) => {
  const brand = await findBrandByRef(req.params.id);
  if (!brand) return res.status(404).json({ status: 'error', message: 'Brand not found' });

  const productCount = await Product.countDocuments({ brand: brand.name });
  if (productCount > 0 && req.query.force !== 'true') {
    return res.status(409).json({
      status: 'error',
      message: `Brand has ${productCount} product(s). Reassign them or pass force=true to archive anyway.`,
    });
  }

  if (req.query.hard === 'true') {
    await Brand.deleteOne({ _id: brand._id });
  } else {
    brand.active = false;
    brand.updatedAt = new Date();
    await brand.save();
  }

  await logAdminAction(req, {
    action: req.query.hard === 'true' ? 'brand.delete' : 'brand.archive',
    entity: 'Brand',
    entityId: brand._id,
    before: { slug: brand.slug, name: brand.name },
    meta: { productCount, force: req.query.force === 'true' },
  });

  res.json({ status: 'success', message: req.query.hard === 'true' ? 'Brand deleted' : 'Brand archived' });
});

module.exports = { listBrands, getBrand, createBrand, updateBrand, deleteBrand };
