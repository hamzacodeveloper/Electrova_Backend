// Admin product management controller
// Routes: /api/v1/admin/products (protect + admin enforced by the admin router)

const asyncHandler = require('express-async-handler');
const Product = require('../models/Product');
const Order = require('../models/Order');
const ErrorResponse = require('../utils/errorResponse');
const {
  paginationFromQuery,
  sortFromQuery,
  escapeRegex,
  isValidObjectId,
  isNonEmptyString,
} = require('../utils/validation');
const { validateProductCreate, validateProductUpdate } = require('../validators/productValidator');
const { logAdminAction } = require('../utils/audit');
const inventoryService = require('../services/inventoryService');

const ALLOWED_FIELDS = [
  'id',
  'slug',
  'title',
  'description',
  'price',
  'originalPrice',
  'discountPercentage',
  'brand',
  'category',
  'subCategory',
  'highlights',
  'image',
  'images',
  'stock',
  'sku',
  'specifications',
  'isNew',
  'isBestSeller',
  'rating',
  'reviewCount',
  'active',
];

function pickAllowed(body) {
  return ALLOWED_FIELDS.reduce((accumulator, field) => {
    if (body[field] !== undefined) accumulator[field] = body[field];
    return accumulator;
  }, {});
}

async function findProductByRef(ref) {
  if (!isNonEmptyString(ref)) return null;
  if (isValidObjectId(ref)) {
    const byObjectId = await Product.findById(ref);
    if (byObjectId) return byObjectId;
  }
  return Product.findOne({ $or: [{ id: String(ref) }, { slug: String(ref) }] });
}

function handleDuplicate(error) {
  if (error && error.code === 11000) {
    const field = Object.keys(error.keyPattern || error.keyValue || {})[0] || 'field';
    return new ErrorResponse(`A product with the same ${field} already exists`, 409);
  }
  return null;
}

// @desc    List products (admin view, includes inactive)
// @route   GET /api/v1/admin/products
// @access  Admin
const listProducts = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginationFromQuery(req.query);
  const threshold = Math.max(parseInt(req.query.lowStockThreshold, 10) || 10, 0);
  const filter = {};

  if (isNonEmptyString(req.query.q)) {
    const regex = new RegExp(escapeRegex(req.query.q.trim()), 'i');
    filter.$or = [{ title: regex }, { slug: regex }, { id: regex }, { brand: regex }, { sku: regex }];
  }
  if (isNonEmptyString(req.query.category)) filter.category = req.query.category;
  if (isNonEmptyString(req.query.brand)) filter.brand = req.query.brand;

  if (req.query.active === 'true' || req.query.active === 'false') {
    filter.active = req.query.active === 'true';
  }

  if (req.query.stockStatus === 'out') filter.stock = { $lte: 0 };
  else if (req.query.stockStatus === 'low') filter.stock = { $gt: 0, $lte: threshold };
  else if (req.query.stockStatus === 'in') filter.stock = { $gt: threshold };

  const sort = sortFromQuery(req.query.sort, ['createdAt', 'updatedAt', 'price', 'title', 'stock', 'rating']);

  const [products, total] = await Promise.all([
    Product.find(filter).sort(sort).skip(skip).limit(limit),
    Product.countDocuments(filter),
  ]);

  res.json({
    status: 'success',
    count: products.length,
    total,
    page,
    limit,
    data: products,
  });
});

// @desc    Get a single product
// @route   GET /api/v1/admin/products/:id
// @access  Admin
const getProduct = asyncHandler(async (req, res) => {
  const product = await findProductByRef(req.params.id);
  if (!product) return res.status(404).json({ status: 'error', message: 'Product not found' });
  res.json({ status: 'success', data: product });
});

// @desc    Create a product
// @route   POST /api/v1/admin/products
// @access  Admin
const createProduct = asyncHandler(async (req, res) => {
  const errors = validateProductCreate(req.body);
  if (errors.length) return res.status(400).json({ status: 'error', message: errors[0] });

  const payload = pickAllowed(req.body);
  if (!payload.id) payload.id = payload.slug;
  payload.active = payload.active !== undefined ? payload.active : true;

  const [idExists, slugExists] = await Promise.all([
    Product.findOne({ id: payload.id }).select('_id'),
    Product.findOne({ slug: payload.slug }).select('_id'),
  ]);
  if (idExists) return res.status(409).json({ status: 'error', message: 'A product with the same id already exists' });
  if (slugExists) return res.status(409).json({ status: 'error', message: 'A product with the same slug already exists' });

  let product;
  try {
    product = await Product.create(payload);
  } catch (error) {
    const duplicate = handleDuplicate(error);
    if (duplicate) return res.status(duplicate.statusCode).json({ status: 'error', message: duplicate.message });
    throw error;
  }

  await logAdminAction(req, {
    action: 'product.create',
    entity: 'Product',
    entityId: product.id,
    after: { id: product.id, slug: product.slug, title: product.title, price: product.price, stock: product.stock },
  });

  res.status(201).json({ status: 'success', data: product });
});

// @desc    Update a product
// @route   PUT /api/v1/admin/products/:id
// @access  Admin
const updateProduct = asyncHandler(async (req, res) => {
  const errors = validateProductUpdate(req.body);
  if (errors.length) return res.status(400).json({ status: 'error', message: errors[0] });

  const product = await findProductByRef(req.params.id);
  if (!product) return res.status(404).json({ status: 'error', message: 'Product not found' });

  const payload = pickAllowed(req.body);

  if (payload.slug && payload.slug !== product.slug) {
    const slugConflict = await Product.findOne({ slug: payload.slug, _id: { $ne: product._id } }).select('_id');
    if (slugConflict) return res.status(409).json({ status: 'error', message: 'A product with the same slug already exists' });
  }
  if (payload.id && payload.id !== product.id) {
    const idConflict = await Product.findOne({ id: payload.id, _id: { $ne: product._id } }).select('_id');
    if (idConflict) return res.status(409).json({ status: 'error', message: 'A product with the same id already exists' });
  }

  const before = { id: product.id, slug: product.slug, title: product.title, price: product.price, stock: product.stock, active: product.active };

  Object.entries(payload).forEach(([key, value]) => {
    product[key] = value;
  });
  product.updatedAt = new Date();

  let saved;
  try {
    saved = await product.save();
  } catch (error) {
    const duplicate = handleDuplicate(error);
    if (duplicate) return res.status(duplicate.statusCode).json({ status: 'error', message: duplicate.message });
    throw error;
  }

  await logAdminAction(req, {
    action: 'product.update',
    entity: 'Product',
    entityId: saved.id,
    before,
    after: { id: saved.id, slug: saved.slug, title: saved.title, price: saved.price, stock: saved.stock, active: saved.active },
  });

  res.json({ status: 'success', data: saved });
});

// @desc    Archive (or hard delete) a product
// @route   DELETE /api/v1/admin/products/:id
// @access  Admin
const deleteProduct = asyncHandler(async (req, res) => {
  const product = await findProductByRef(req.params.id);
  if (!product) return res.status(404).json({ status: 'error', message: 'Product not found' });

  const hard = req.query.hard === 'true';
  if (hard) {
    const referenced = await Order.countDocuments({ 'items.product': product._id });
    if (referenced > 0) {
      return res.status(409).json({
        status: 'error',
        message: 'Cannot permanently delete a product referenced by existing orders. Archive it instead.',
      });
    }
    await Product.deleteOne({ _id: product._id });
  } else {
    product.active = false;
    product.updatedAt = new Date();
    await product.save();
  }

  await logAdminAction(req, {
    action: hard ? 'product.delete' : 'product.archive',
    entity: 'Product',
    entityId: product.id,
    before: { id: product.id, title: product.title, active: product.active },
  });

  res.json({ status: 'success', message: hard ? 'Product deleted' : 'Product archived' });
});

// @desc    Adjust stock by a signed delta
// @route   POST /api/v1/admin/products/:id/stock
// @access  Admin
const adjustStock = asyncHandler(async (req, res) => {
  const delta = Number(req.body.delta);
  if (!Number.isInteger(delta) || delta === 0) {
    return res.status(400).json({ status: 'error', message: 'delta must be a non-zero integer' });
  }

  const product = await findProductByRef(req.params.id);
  if (!product) return res.status(404).json({ status: 'error', message: 'Product not found' });

  const updated = await inventoryService.adjustStock(product, delta, {
    actor: req.user._id,
    reason: req.body.reason,
    note: req.body.note,
  });

  await logAdminAction(req, {
    action: 'product.stock_adjust',
    entity: 'Product',
    entityId: updated.id,
    before: { stock: updated.stock - delta },
    after: { stock: updated.stock },
    meta: { delta, reason: req.body.reason, note: req.body.note },
  });

  res.json({ status: 'success', data: { id: updated.id, stock: updated.stock } });
});

module.exports = {
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  adjustStock,
};
