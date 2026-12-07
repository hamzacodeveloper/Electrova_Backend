// Review routes for /api/v1/reviews
const express = require('express');
const router = express.Router();

const {
  createReview,
  getProductReviews,
  updateReviewStatus,
  getApprovedProductReviews,
} = require('../controllers/reviewController');
const { protect, admin } = require('../middleware/auth');

// Public routes
router.route('/product/:productId/approved').get(getApprovedProductReviews);
router.route('/product/:productId').get(getProductReviews);

// Protected routes
router.route('/').post(protect, createReview);

// Admin routes
router.route('/:id/status').put(protect, admin, updateReviewStatus);

module.exports = router;
