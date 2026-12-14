// Admin API index: mounts all /api/v1/admin/* sub-routers behind admin auth.
const express = require('express');
const { protect, admin } = require('../middleware/auth');

const router = express.Router();

router.use(protect, admin);

router.use('/products', require('./adminProductRoutes'));
router.use('/categories', require('./adminCategoryRoutes'));
router.use('/brands', require('./adminBrandRoutes'));
router.use('/banners', require('./adminBannerRoutes'));
router.use('/users', require('./adminUserRoutes'));
router.use('/orders', require('./adminOrderRoutes'));
router.use('/coupons', require('./adminCouponRoutes'));
router.use('/inventory', require('./adminInventoryRoutes'));
router.use('/uploads', require('./adminUploadRoutes'));
router.use('/stats', require('./adminStatsRoutes'));
router.use('/audit-logs', require('./adminAuditRoutes'));

module.exports = router;
