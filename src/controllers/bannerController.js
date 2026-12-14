// Banner controller for public catalog APIs
// Maps to frontend banner data and Banners API requirements from Backend.md

const Banner = require('../models/Banner');
const asyncHandler = require('express-async-handler');

// @desc    Get active homepage banners
// @route   GET /api/v1/banners/active
// @access  Public
const getActiveBanners = asyncHandler(async (req, res) => {
  try {
    const now = new Date();
    const banners = await Banner.find({
      isActive: true,
      $and: [
        { $or: [{ startDate: { $exists: false } }, { startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ endDate: { $exists: false } }, { endDate: null }, { endDate: { $gte: now } }] },
      ],
    })
      .sort({ order: 1 });

    res.json({
      status: 'success',
      count: banners.length,
      data: banners,
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Server error while fetching banners',
    });
  }
});

// @desc    Get all banners (admin/internal use)
// @route   GET /api/v1/banners
// @access  Private (would be protected in full implementation)
const getBanners = asyncHandler(async (req, res) => {
  try {
    const banners = await Banner.find()
      .sort({ order: 1 });

    res.json({
      status: 'success',
      count: banners.length,
      data: banners,
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Server error while fetching banners',
    });
  }
});

// @desc    Get single banner by order index
// @route   GET /api/v1/banners/:index
// @access  Public
const getBannerByIndex = asyncHandler(async (req, res) => {
  try {
    const index = parseInt(req.params.index, 10);

    const banner = await Banner.findOne({ order: index });

    if (!banner) {
      return res.status(404).json({
        status: 'not found',
        message: 'Banner not found',
      });
    }

    res.json({
      status: 'success',
      data: banner,
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Server error while fetching banner',
    });
  }
});

module.exports = {
  getActiveBanners,
  getBanners,
  getBannerByIndex,
};