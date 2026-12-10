const asyncHandler = require('express-async-handler');
const validator = require('validator');
const NewsletterSubscriber = require('../models/NewsletterSubscriber');

// @desc    Subscribe an email to the newsletter
// @route   POST /api/v1/newsletter
// @access  Public
const subscribe = asyncHandler(async (req, res) => {
  const { email, source } = req.body;

  if (typeof email !== 'string' || !validator.isEmail(email)) {
    return res.status(400).json({
      status: 'error',
      message: 'Please provide a valid email address',
    });
  }

  const normalizedEmail = email.toLowerCase().trim();

  // Idempotent: re-subscribing an existing address succeeds without duplicates.
  await NewsletterSubscriber.findOneAndUpdate(
    { email: normalizedEmail },
    {
      $set: { status: 'subscribed' },
      $setOnInsert: {
        email: normalizedEmail,
        source: typeof source === 'string' ? source.slice(0, 40) : 'website',
      },
    },
    { upsert: true, new: true, runValidators: true }
  );

  res.status(200).json({
    status: 'success',
    message: 'You are subscribed to the Electrova newsletter.',
    data: { email: normalizedEmail },
  });
});

module.exports = { subscribe };
