// Contact message controller for Electrova eCommerce backend
// Handles contact form submissions and customer communications

const asyncHandler = require('express-async-handler');
const validator = require('validator');
const ContactMessage = require('../models/ContactMessage');

// @desc    Submit contact form
// @route   POST /api/v1/contact
// @access  Public
const submitContactMessage = asyncHandler(async (req, res) => {
  const { name, email, subject, message } = req.body;

  if (!name || !email || !subject || !message) {
    return res.status(400).json({
      status: 'error',
      message: 'Please provide name, email, subject and message',
    });
  }

  // Validate email format
  if (!validator.isEmail(email)) {
    return res.status(400).json({
      status: 'error',
      message: 'Please provide a valid email address',
    });
  }

  // Create contact message
  const contactMessage = await ContactMessage.create({
    name,
    email,
    subject,
    message,
    userAgent: req.get('User-Agent') || '',
    ipAddress: req.ip || req.socket.remoteAddress,
  });

  res.status(201).json({
    status: 'success',
    data: contactMessage,
  });
});

// @desc    Get all contact messages (admin)
// @route   GET /api/v1/contact
// @access  Admin only
const getContactMessages = asyncHandler(async (req, res) => {
  const { status, category } = req.query;

  // Build query
  const query = {};

  if (status) {
    query.status = status;
  }

  if (category) {
    query.category = category;
  }

  const messages = await ContactMessage.find(query)
    .sort({ createdAt: -1 })
    .limit(100);

  res.status(200).json({
    status: 'success',
    count: messages.length,
    data: messages,
  });
});

// @desc    Update contact message status (admin)
// @route   PUT /api/v1/contact/:id/status
// @access  Admin only
const updateMessageStatus = asyncHandler(async (req, res) => {
  const { status, category } = req.body;

  const message = await ContactMessage.findById(req.params.id);

  if (!message) {
    return res.status(404).json({
      status: 'not found',
      message: 'Contact message not found',
    });
  }

  if (status) {
    message.status = status;
  }

  if (category) {
    message.category = category;
  }

  await message.save();

  res.status(200).json({
    status: 'success',
    data: message,
  });
});

// @desc    Get single contact message (admin)
// @route   GET /api/v1/contact/:id
// @access  Admin only
const getContactMessage = asyncHandler(async (req, res) => {
  const message = await ContactMessage.findById(req.params.id);

  if (!message) {
    return res.status(404).json({
      status: 'not found',
      message: 'Contact message not found',
    });
  }

  res.status(200).json({
    status: 'success',
    data: message,
  });
});

module.exports = {
  submitContactMessage,
  getContactMessages,
  updateMessageStatus,
  getContactMessage,
};