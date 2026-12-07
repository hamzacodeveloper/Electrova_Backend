// Category routes for /api/v1/categories
// Connects category controllers to Express router

const express = require('express');
const router = express.Router();

const {
  getCategories,
  getCategoryBySlug,
  getCategoryDetailsBySlug,
} = require('../controllers/categoryController');

// @route   GET /api/v1/categories
// @desc    Get all categories
// @access  Public
router.get('/', getCategories);

// @route   GET /api/v1/categories/:slug
// @desc    Get category by slug with products
// @access  Public
router.get('/:slug', getCategoryBySlug);

// @route   GET /api/v1/categories/details/:slug
// @desc    Get category details by slug with products
// @access  Public
router.get('/details/:slug', getCategoryDetailsBySlug);

module.exports = router;