const express = require('express');
const router = express.Router();

const { subscribe } = require('../controllers/newsletterController');
const { rateLimit } = require('../middleware/rateLimit');

const newsletterLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 10 });

router.route('/').post(newsletterLimiter, subscribe);

module.exports = router;
