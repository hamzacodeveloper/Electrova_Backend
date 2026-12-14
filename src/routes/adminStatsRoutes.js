// Admin statistics routes
const express = require('express');
const {
  getOverview,
  getSales,
  getTopProducts,
  getLowStock,
  getRecentOrders,
  getCustomerStats,
} = require('../controllers/adminStatsController');

const router = express.Router();

router.get('/overview', getOverview);
router.get('/sales', getSales);
router.get('/top-products', getTopProducts);
router.get('/low-stock', getLowStock);
router.get('/recent-orders', getRecentOrders);
router.get('/customers', getCustomerStats);

module.exports = router;
