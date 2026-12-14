// Admin inventory routes
const express = require('express');
const { listInventoryLogs } = require('../controllers/adminInventoryController');

const router = express.Router();

router.get('/logs', listInventoryLogs);

module.exports = router;
