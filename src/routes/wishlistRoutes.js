// Wishlist routes for /api/v1/wishlist
const express = require('express');
const router = express.Router();

const {
  getWishlist,
  addItem,
  removeItem,
  clearWishlist,
} = require('../controllers/wishlistController');
const { optionalAuth } = require('../middleware/auth');

router.get('/', optionalAuth, getWishlist);
router.post('/', optionalAuth, addItem);
router.delete('/', optionalAuth, clearWishlist);
router.delete('/:productId', optionalAuth, removeItem);

module.exports = router;
