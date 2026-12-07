// Review controller for Electrova eCommerce backend
// Handles review creation, moderation, and retrieval

const asyncHandler = require('express-async-handler');
const mongoose = require('mongoose');
const Review = require('../models/Review');
const Product = require('../models/Product');

async function resolveProduct(ref) {
  if (!ref) return null;
  if (mongoose.Types.ObjectId.isValid(ref) && String(ref).length === 24) {
    const byObjectId = await Product.findById(ref);
    if (byObjectId) return byObjectId;
  }
  return Product.findOne({ $or: [{ id: String(ref) }, { slug: String(ref) }] });
}

// @desc    Create a new review
// @route   POST /api/v1/reviews
// @access  Private
const createReview = asyncHandler(async (req, res) => {
  const { productId, rating, title, text } = req.body;

  if (!productId || !rating) {
    return res.status(400).json({
      status: 'error',
      message: 'Product ID and rating are required',
    });
  }

  const product = await resolveProduct(productId);

  if (!product) {
    return res.status(404).json({
      status: 'not found',
      message: 'Product not found',
    });
  }

  // Prevent duplicate reviews per user/product
  const existingReview = await Review.findOne({ product: product._id, user: req.user._id });

  if (existingReview) {
    return res.status(400).json({
      status: 'error',
      message: 'You have already reviewed this product',
    });
  }

  // Create review
  const review = await Review.create({
    product: product._id,
    productId: product.id,
    user: req.user._id,
    name: req.user.name,
    email: req.user.email,
    rating: Number(rating),
    title: title || '',
    text: text || '',
    isVerifiedPurchase: false,
  });

  // Update product's review count
  product.reviewCount = (product.reviewCount || 0) + 1;
  await product.save({ validateBeforeSave: false });

  res.status(201).json({
    status: 'success',
    data: review,
  });
});

// @desc    Get reviews for a product
// @route   GET /api/v1/reviews/product/:productId
// @access  Public
const getProductReviews = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const { status } = req.query; // filter by status: pending/approved/rejected

  // Build query
  const query = { product: productId };

  if (status && status !== 'all') {
    query.status = status;
  }

  const reviews = await Review.find(query)
    .sort({ createdAt: -1 })
    .limit(20);

  // Only return approved reviews by default
  const approvedReviews = reviews.filter(r => r.status === 'approved');

  res.status(200).json({
    status: 'success',
    count: approvedReviews.length,
    data: approvedReviews,
  });
});

// @desc    Approve/reject a review (admin)
// @route   PUT /api/v1/reviews/:id/status
// @access  Admin only
const updateReviewStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;

  if (!status || !['pending', 'approved', 'rejected'].includes(status)) {
    return res.status(400).json({
      status: 'error',
      message: 'Invalid status value. Must be one of: pending, approved, rejected',
    });
  }

  const review = await Review.findById(req.params.id);

  if (!review) {
    return res.status(404).json({
      status: 'not found',
      message: 'Review not found',
    });
  }

  review.status = status;
  await review.save();

  res.status(200).json({
    status: 'success',
    data: review,
  });
});

// @desc    Get approved reviews for a product (public endpoint)
// @route   GET /api/v1/reviews/product/:productId/approved
// @access  Public
const getApprovedProductReviews = asyncHandler(async (req, res) => {
  const { productId } = req.params;

  const reviews = await Review.find({
    product: productId,
    status: 'approved',
  })
    .sort({ createdAt: -1 })
    .limit(10);

  res.status(200).json({
    status: 'success',
    count: reviews.length,
    data: reviews,
  });
});

module.exports = {
  createReview,
  getProductReviews,
  updateReviewStatus,
  getApprovedProductReviews,
};