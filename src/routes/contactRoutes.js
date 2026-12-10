// Contact routes for /api/v1/contact
// Connects contact controllers to Express router

const express = require('express');
const router = express.Router();
const { protect, admin } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');

const contactLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 5 });

const {
  submitContactMessage,
  getContactMessages,
  updateMessageStatus,
  getContactMessage,
} = require('../controllers/contactController');

// Public routes
router.route('/').post(contactLimiter, submitContactMessage);

// Admin routes
router.route('/').get(protect, admin, getContactMessages);
router.route('/:id/status').put(protect, admin, updateMessageStatus);
router.route('/:id').get(protect, admin, getContactMessage);

module.exports = router;