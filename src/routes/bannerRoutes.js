// Banner routes for /api/v1/banners
// Connects banner controllers to Express router

const express = require('express');
const router = express.Router();
const { protect, admin } = require('../middleware/auth');

const {
  getActiveBanners,
  getBanners,
  getBannerByIndex,
} = require('../controllers/bannerController');

// @route   GET /api/v1/banners/active
// @desc    Get active homepage banners
// @access  Public
router.get('/active', getActiveBanners);

// @route   GET /api/v1/banners
// @desc    Get all banners (including inactive)
// @access  Private/Admin
router.get('/', protect, admin, getBanners);

// @route   GET /api/v1/banners/:index
// @desc    Get single banner by order index
// @access  Public
router.get('/:index', getBannerByIndex);

module.exports = router;