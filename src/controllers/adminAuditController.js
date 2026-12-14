// Admin audit log controller
// Routes: /api/v1/admin/audit-logs (read-only)

const asyncHandler = require('express-async-handler');
const AuditLog = require('../models/AuditLog');
const { paginationFromQuery, sortFromQuery, isNonEmptyString, isValidObjectId, parseDate } = require('../utils/validation');

const listAuditLogs = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginationFromQuery(req.query, { defaultLimit: 30, maxLimit: 200 });
  const filter = {};

  if (isNonEmptyString(req.query.action)) filter.action = req.query.action;
  if (isNonEmptyString(req.query.entity)) filter.entity = req.query.entity;
  if (isNonEmptyString(req.query.entityId)) filter.entityId = req.query.entityId;
  if (isNonEmptyString(req.query.actor) && isValidObjectId(req.query.actor)) filter.actor = req.query.actor;

  const from = parseDate(req.query.from);
  const to = parseDate(req.query.to);
  if (from || to) {
    filter.at = {};
    if (from) filter.at.$gte = from;
    if (to) filter.at.$lte = to;
  }

  const sort = sortFromQuery(req.query.sort, ['at', 'action', 'entity'], { at: -1 });

  const [logs, total] = await Promise.all([
    AuditLog.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    AuditLog.countDocuments(filter),
  ]);

  res.json({ status: 'success', count: logs.length, total, page, limit, data: logs });
});

module.exports = { listAuditLogs };
