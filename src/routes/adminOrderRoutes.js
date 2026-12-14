// Admin order routes
const express = require('express');
const {
  listOrders,
  getOrder,
  updateStatus,
  updatePaymentStatus,
  updateTracking,
  cancelOrder,
  refundOrder,
} = require('../controllers/adminOrderController');

const router = express.Router();

router.route('/').get(listOrders);
router.put('/:id/status', updateStatus);
router.put('/:id/payment-status', updatePaymentStatus);
router.put('/:id/tracking', updateTracking);
router.post('/:id/cancel', cancelOrder);
router.post('/:id/refund', refundOrder);
router.route('/:id').get(getOrder);

module.exports = router;
