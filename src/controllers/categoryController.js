// Category controller for public catalog APIs
// Maps to frontend categoryService.js function contracts

const Category = require('../models/Category');
const Product = require('../models/Product');
const asyncHandler = require('express-async-handler');

// Full slug -> display name map matching frontend data
const CATEGORY_SLUG_MAP = {
  'smart-watches': 'Smart Watches',
  'wireless-earbuds': 'Wireless Earbuds',
  'earbuds': 'Wireless Earbuds',
  'headphones': 'Headphones',
  'bluetooth-speakers': 'Bluetooth Speakers',
  'power-banks': 'Power Banks',
  'wireless-chargers': 'Wireless Chargers',
  'mobile-accessories': 'Mobile Accessories',
  'smart-gadgets': 'Smart Gadgets',
  'audio-tech': 'Audio Tech',
  'digital-electronics': 'Digital Electronics',
};

function slugToName(slug) {
  return CATEGORY_SLUG_MAP[slug] || null;
}

// @desc    Get all categories
// @route   GET /api/v1/categories
// @access  Public
const getCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find({ active: true }).sort({ order: 1 }).lean();

  const data = categories.map((cat) => ({
    slug: cat.slug,
    name: cat.name,
    image: cat.image,
    href: `/categories/${cat.slug}`,
  }));

  res.json({ status: 'success', count: data.length, data });
});

// @desc    Get category by slug with products
// @route   GET /api/v1/categories/:slug
// @access  Public
const getCategoryBySlug = asyncHandler(async (req, res) => {
  const categorySlug = req.params.slug;
  const category = await Category.findOne({ slug: categorySlug }).lean();

  // A category document that exists but is disabled must not be reachable,
  // even if its slug is present in the static fallback map.
  if (category && category.active === false) {
    return res.status(404).json({ status: 'not found', message: 'Category not found' });
  }

  const categoryName = category ? category.name : slugToName(categorySlug);

  if (!categoryName) {
    return res.status(404).json({ status: 'not found', message: 'Category not found' });
  }

  const products = await Product.find({
    category: categoryName,
    active: { $ne: false },
  }).sort({ createdAt: -1 });

  res.json({
    status: 'success',
    category: categoryName,
    data: {
      slug: categorySlug,
      name: categoryName,
      image: category ? category.image : undefined,
      description: category ? category.description : undefined,
      products,
    },
  });
});

// @desc    Get category details by slug
// @route   GET /api/v1/categories/details/:slug
// @access  Public
const getCategoryDetailsBySlug = asyncHandler(async (req, res) => {
  const categorySlug = req.params.slug;

  if (categorySlug === 'all') {
    const products = await Product.find({ active: true }).sort({ createdAt: -1 });
    return res.json({
      status: 'success',
      category: 'All Products',
      productsCount: products.length,
      data: {
        slug: 'all',
        name: 'All Products',
        banner: null,
        products,
      },
    });
  }

  const category = await Category.findOne({ slug: categorySlug }).lean();

  if (category && category.active === false) {
    return res.status(404).json({ status: 'not found', message: 'Category not found' });
  }

  const categoryName = category ? category.name : slugToName(categorySlug);

  if (!categoryName) {
    return res.status(404).json({ status: 'not found', message: 'Category not found' });
  }

  const products = await Product.find({
    category: categoryName,
    active: { $ne: false },
  }).sort({ createdAt: -1 });

  res.json({
    status: 'success',
    category: categoryName,
    productsCount: products.length,
    data: {
      slug: categorySlug,
      name: categoryName,
      image: category ? category.image : undefined,
      description: category ? category.description : undefined,
      products,
    },
  });
});

module.exports = {
  getCategories,
  getCategoryBySlug,
  getCategoryDetailsBySlug,
};
