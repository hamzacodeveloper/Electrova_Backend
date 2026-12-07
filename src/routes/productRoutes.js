// Product routes for /api/v1/products
// Connects product controllers to Express router

const express = require('express');
const router = express.Router({
  caseSensitive: true,
});

const {
  getProducts,
  getProductBySlug,
  getProductsByCategorySlug,
  getRelatedProducts,
  getProductHighlights,
  getProductById,
} = require('../controllers/productController');

// @route   GET /api/v1/products
// @desc    Get all products with filters, search, sort, pagination
// @access  Public
router.get('/', getProducts);

// @route   GET /api/v1/products/by-id/:id
// @desc    Get single product by stable frontend id
// @access  Public
router.get('/by-id/:id', getProductById);

// @route   GET /api/v1/products/category/:slug
// @desc    Get products by category slug
// @access  Public
router.get('/category/:slug', getProductsByCategorySlug);

// @route   GET /api/v1/products/:slug/related
// @desc    Get related products
// @access  Public
router.get('/:slug/related', getRelatedProducts);

// @route   GET /api/v1/products/:slug/highlights
// @desc    Get product highlights
// @access  Public
router.get('/:slug/highlights', getProductHighlights);

// @route   GET /api/v1/products/:slug
// @desc    Get single product by slug
// @access  Public
router.get('/:slug', getProductBySlug);

module.exports = router;