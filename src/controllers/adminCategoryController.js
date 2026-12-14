// Admin category management controller
// Routes: /api/v1/admin/categories

const asyncHandler = require('express-async-handler');
const Category = require('../models/Category');
const Product = require('../models/Product');
const { isNonEmptyString, isValidObjectId } = require('../utils/validation');
const { validateCategoryCreate, validateCategoryUpdate } = require('../validators/categoryValidator');
const { logAdminAction } = require('../utils/audit');

const ALLOWED_FIELDS = ['slug', 'name', 'description', 'image', 'parent', 'order', 'active'];

function pickAllowed(body) {
  return ALLOWED_FIELDS.reduce((accumulator, field) => {
    if (body[field] !== undefined) accumulator[field] = body[field];
    return accumulator;
  }, {});
}

async function findCategoryByRef(ref) {
  if (!isNonEmptyString(ref)) return null;
  if (isValidObjectId(ref)) {
    const byObjectId = await Category.findById(ref);
    if (byObjectId) return byObjectId;
  }
  return Category.findOne({ slug: String(ref) });
}

function duplicateResponse(error) {
  if (error && error.code === 11000) {
    const field = Object.keys(error.keyPattern || error.keyValue || {})[0] || 'field';
    return { status: 'error', message: `A category with the same ${field} already exists` };
  }
  return null;
}

const listCategories = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.active === 'true' || req.query.active === 'false') {
    filter.active = req.query.active === 'true';
  }
  if (isNonEmptyString(req.query.parent)) {
    filter.parent = req.query.parent === 'null' ? null : req.query.parent;
  }

  const categories = await Category.find(filter).sort({ order: 1, name: 1 });

  const counts = await Product.aggregate([
    { $match: { category: { $in: categories.map((category) => category.name) } } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const countByCategory = counts.reduce((accumulator, entry) => {
    accumulator[entry._id] = entry.count;
    return accumulator;
  }, {});

  const data = categories.map((category) => ({
    ...category.toObject(),
    productCount: countByCategory[category.name] || 0,
  }));

  res.json({ status: 'success', count: data.length, data });
});

const getCategory = asyncHandler(async (req, res) => {
  const category = await findCategoryByRef(req.params.id);
  if (!category) return res.status(404).json({ status: 'error', message: 'Category not found' });
  res.json({ status: 'success', data: category });
});

const createCategory = asyncHandler(async (req, res) => {
  const errors = validateCategoryCreate(req.body);
  if (errors.length) return res.status(400).json({ status: 'error', message: errors[0] });

  const payload = pickAllowed(req.body);
  payload.slug = payload.slug.toLowerCase();
  payload.active = payload.active !== undefined ? payload.active : true;

  const [slugExists, nameExists] = await Promise.all([
    Category.findOne({ slug: payload.slug }).select('_id'),
    Category.findOne({ name: payload.name }).select('_id'),
  ]);
  if (slugExists) return res.status(409).json({ status: 'error', message: 'A category with the same slug already exists' });
  if (nameExists) return res.status(409).json({ status: 'error', message: 'A category with the same name already exists' });

  let category;
  try {
    category = await Category.create(payload);
  } catch (error) {
    const duplicate = duplicateResponse(error);
    if (duplicate) return res.status(409).json(duplicate);
    throw error;
  }

  await logAdminAction(req, {
    action: 'category.create',
    entity: 'Category',
    entityId: category._id,
    after: { slug: category.slug, name: category.name },
  });

  res.status(201).json({ status: 'success', data: category });
});

const updateCategory = asyncHandler(async (req, res) => {
  const errors = validateCategoryUpdate(req.body);
  if (errors.length) return res.status(400).json({ status: 'error', message: errors[0] });

  const category = await findCategoryByRef(req.params.id);
  if (!category) return res.status(404).json({ status: 'error', message: 'Category not found' });

  const payload = pickAllowed(req.body);
  if (payload.slug) payload.slug = payload.slug.toLowerCase();

  if (payload.slug && payload.slug !== category.slug) {
    const conflict = await Category.findOne({ slug: payload.slug, _id: { $ne: category._id } }).select('_id');
    if (conflict) return res.status(409).json({ status: 'error', message: 'A category with the same slug already exists' });
  }
  if (payload.name && payload.name !== category.name) {
    const conflict = await Category.findOne({ name: payload.name, _id: { $ne: category._id } }).select('_id');
    if (conflict) return res.status(409).json({ status: 'error', message: 'A category with the same name already exists' });
  }

  const before = { slug: category.slug, name: category.name, active: category.active };
  Object.entries(payload).forEach(([key, value]) => {
    category[key] = value;
  });
  category.updatedAt = new Date();
  await category.save();

  await logAdminAction(req, {
    action: 'category.update',
    entity: 'Category',
    entityId: category._id,
    before,
    after: { slug: category.slug, name: category.name, active: category.active },
  });

  res.json({ status: 'success', data: category });
});

const deleteCategory = asyncHandler(async (req, res) => {
  const category = await findCategoryByRef(req.params.id);
  if (!category) return res.status(404).json({ status: 'error', message: 'Category not found' });

  const productCount = await Product.countDocuments({ category: category.name });
  if (productCount > 0 && req.query.force !== 'true') {
    return res.status(409).json({
      status: 'error',
      message: `Category has ${productCount} product(s). Reassign them or pass force=true to archive anyway.`,
    });
  }

  if (req.query.hard === 'true') {
    await Category.deleteOne({ _id: category._id });
  } else {
    category.active = false;
    category.updatedAt = new Date();
    await category.save();
  }

  await logAdminAction(req, {
    action: req.query.hard === 'true' ? 'category.delete' : 'category.archive',
    entity: 'Category',
    entityId: category._id,
    before: { slug: category.slug, name: category.name },
    meta: { productCount, force: req.query.force === 'true' },
  });

  res.json({ status: 'success', message: req.query.hard === 'true' ? 'Category deleted' : 'Category archived' });
});

module.exports = {
  listCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
};
