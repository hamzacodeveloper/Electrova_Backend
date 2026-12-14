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
  validateResetPasswordToken,
  changePassword,
  refreshToken,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30 });
const forgotLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5 });
const resetLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });
const passwordChangeLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5 });
const refreshLimiter = rateLimit({ windowMs: 60 * 1000, max: 60 });

// Public routes (rate limited against brute force / abuse)
router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.post('/forgot-password', forgotLimiter, forgotPassword);
router.post('/reset-password/validate', resetLimiter, validateResetPasswordToken);
router.put('/reset-password', resetLimiter, resetPassword);
router.put('/change-password', protect, passwordChangeLimiter, changePassword);

// Session routes. Logout is intentionally public: it must be able to clear the
// cookies even when the access token has expired (the refresh cookie may still
// be valid). Requiring authentication here stranded users in a logged-in gate.
router.get('/me', protect, getCurrentUser);
router.route('/logout').get(logout).post(logout, authLimiter);
router.post('/refresh-token', refreshLimiter, refreshToken);

module.exports = router;