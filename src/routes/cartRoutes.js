// Cart routes for /api/v1/cart
const express = require('express');
const router = express.Router();

const {
  getCart,
  addItem,
  removeItem,
  updateQuantity,
  clearCart,
  mergeCart,
} = require('../controllers/cartController');
const { protect, optionalAuth } = require('../middleware/auth');

router.get('/', optionalAuth, getCart);
router.post('/', optionalAuth, addItem);
router.delete('/', optionalAuth, clearCart);
router.post('/clear', optionalAuth, clearCart);
router.post('/merge', protect, mergeCart);
router.delete('/items/:productId', optionalAuth, removeItem);
router.patch('/items/:productId', optionalAuth, updateQuantity);

module.exports = router;
