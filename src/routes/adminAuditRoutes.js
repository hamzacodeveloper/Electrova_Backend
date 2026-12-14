// Admin audit log routes
const express = require('express');
const { listAuditLogs } = require('../controllers/adminAuditController');

const router = express.Router();

router.get('/', listAuditLogs);

module.exports = router;
