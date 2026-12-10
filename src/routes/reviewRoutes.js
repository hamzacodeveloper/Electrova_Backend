// Review routes for /api/v1/reviews
const express = require('express');
const router = express.Router();

const {
  createReview,
  getProductReviews,
  updateReviewStatus,
  getApprovedProductReviews,
} = require('../controllers/reviewController');
const { protect, admin, optionalAuth } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');

const reviewLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });

// Public routes
router.route('/product/:productId/approved').get(getApprovedProductReviews);
router.route('/product/:productId').get(optionalAuth, getProductReviews);

// Protected routes
router.route('/').post(protect, reviewLimiter, createReview);

// Admin routes
router.route('/:id/status').put(protect, admin, updateReviewStatus);

module.exports = router;
