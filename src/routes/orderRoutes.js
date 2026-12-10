// Order routes for /api/v1/orders
// Connects order controllers to Express router

const express = require('express');
const router = express.Router();

const {
  createOrder,
  getOrder,
  getOrderHistory,
  getOrderTotalInCurrency,
  cancelOrder,
} = require('../controllers/orderController');
const { protect } = require('../middleware/auth');

// Protected routes
router.route('/').post(protect, createOrder);
router.route('/').get(protect, getOrderHistory);

router.route('/:id/cancel').put(protect, cancelOrder);
router.route('/:id/total-in-currency/:targetCurrency').get(protect, getOrderTotalInCurrency);
router.route('/:id').get(protect, getOrder);

module.exports = router;