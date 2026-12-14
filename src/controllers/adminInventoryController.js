// Admin inventory ledger controller (read-only log view).
const asyncHandler = require('express-async-handler');
const InventoryLog = require('../models/InventoryLog');
const Product = require('../models/Product');
const {
  paginationFromQuery,
  sortFromQuery,
  isNonEmptyString,
  isValidObjectId,
  parseDate,
} = require('../utils/validation');

const listInventoryLogs = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginationFromQuery(req.query, { defaultLimit: 30, maxLimit: 200 });
  const filter = {};

  if (isNonEmptyString(req.query.type)) filter.type = req.query.type;
  if (isNonEmptyString(req.query.orderId)) filter.orderId = req.query.orderId;

  if (isNonEmptyString(req.query.product)) {
    if (isValidObjectId(req.query.product)) {
      filter.product = req.query.product;
    } else {
      const product = await Product.findOne({
        $or: [{ id: req.query.product }, { slug: req.query.product }],
      }).select('_id');
      if (!product) return res.json({ status: 'success', count: 0, total: 0, page, limit, data: [] });
      filter.product = product._id;
    }
  }

  const from = parseDate(req.query.from);
  const to = parseDate(req.query.to);
  if (from || to) {
    filter.at = {};
    if (from) filter.at.$gte = from;
    if (to) filter.at.$lte = to;
  }

  const sort = sortFromQuery(req.query.sort, ['at', 'delta', 'type'], { at: -1 });

  const [logs, total] = await Promise.all([
    InventoryLog.find(filter).sort(sort).skip(skip).limit(limit).populate('actor', 'name email').lean(),
    InventoryLog.countDocuments(filter),
  ]);

  res.json({ status: 'success', count: logs.length, total, page, limit, data: logs });
});

module.exports = { listInventoryLogs };
