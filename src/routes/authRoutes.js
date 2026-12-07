// Auth routes for /api/v1/auth
// Connects auth controllers to Express router

const express = require('express');
const router = express.Router();

const {
  register,
  login,
  getCurrentUser,
  logout,
  forgotPassword,
  resetPassword,
  refreshToken,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

// Public routes
router.post('/register', register);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.put('/reset-password/:token', resetPassword);

// Private routes
router.get('/me', protect, getCurrentUser);
router.get('/logout', protect, logout);
router.post('/refresh-token', refreshToken);

module.exports = router;