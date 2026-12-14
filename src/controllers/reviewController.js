// Review controller for Electrova eCommerce backend
// Handles review creation, moderation, and retrieval

const asyncHandler = require('express-async-handler');
const Review = require('../models/Review');
const Product = require('../models/Product');
const { resolveActiveProduct } = require('../utils/productResolver');

// @desc    Create a new review
// @route   POST /api/v1/reviews
// @access  Private
const createReview = asyncHandler(async (req, res) => {
  const { productId, rating, title, text } = req.body;

  const numericRating = Number(rating);
  if (
    !productId ||
    !Number.isInteger(numericRating) ||
    numericRating < 1 ||
    numericRating > 5
  ) {
    return res.status(400).json({
      status: 'error',
      message: 'Product ID and a whole-number rating from 1 to 5 are required',
    });
  }

  const product = await resolveActiveProduct(productId);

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

  // Create review. The partial unique index on { user, product } closes the
  // race between the duplicate check above and this insert.
  let review;
  try {
    review = await Review.create({
      product: product._id,
      productId: product.id,
      user: req.user._id,
      name: req.user.name,
      email: req.user.email,
      rating: numericRating,
      title: typeof title === 'string' ? title.slice(0, 120) : '',
      text: typeof text === 'string' ? text.slice(0, 1000) : '',
      isVerifiedPurchase: false,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        status: 'error',
        message: 'You have already reviewed this product',
      });
    }
    throw error;
  }

  // Note: product rating/count are intentionally not mutated here. Reviews are
  // created as pending and must not affect public product ratings until approved.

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

  const product = await resolveActiveProduct(productId);

  if (!product) {
    return res.status(404).json({
      status: 'not found',
      message: 'Product not found',
    });
  }

  // Build query against the resolved ObjectId reference.
  const query = { product: product._id };

  // Only admins may read non-approved reviews. Public callers always get
  // approved reviews, regardless of the supplied status parameter.
  const isAdmin = req.user && req.user.role === 'admin';
  const requestedStatus =
    typeof status === 'string' && ['pending', 'approved', 'rejected', 'all'].includes(status)
      ? status
      : null;

  if (isAdmin && requestedStatus) {
    if (requestedStatus !== 'all') query.status = requestedStatus;
  } else {
    query.status = 'approved';
  }

  const reviews = await Review.find(query)
    .sort({ createdAt: -1 })
    .limit(20);

  res.status(200).json({
    status: 'success',
    count: reviews.length,
    data: reviews,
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

  const previousStatus = review.status;
  review.status = status;
  await review.save();

  // Keep the product's public review count in step with moderation changes.
  if (previousStatus !== 'approved' && status === 'approved') {
    await Product.findByIdAndUpdate(review.product, { $inc: { reviewCount: 1 } });
  } else if (previousStatus === 'approved' && status !== 'approved') {
    await Product.findByIdAndUpdate(review.product, { $inc: { reviewCount: -1 } });
  }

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

  const product = await resolveActiveProduct(productId);

  if (!product) {
    return res.status(200).json({
      status: 'success',
      count: 0,
      data: [],
    });
  }

  const reviews = await Review.find({
    product: product._id,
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
