// Admin analytics / statistics controller
// Routes: /api/v1/admin/stats
// Revenue is grouped by currency (grandTotal is stored in the order currency).

const asyncHandler = require('express-async-handler');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const { parseDate } = require('../utils/validation');

const DAY_MS = 24 * 60 * 60 * 1000;

function countWindow(days) {
  return new Date(Date.now() - days * DAY_MS);
}

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

const REVENUE_MATCH = { paymentStatus: 'paid', status: { $ne: 'cancelled' } };

async function revenueByCurrency(match = {}) {
  const rows = await Order.aggregate([
    { $match: { ...REVENUE_MATCH, ...match } },
    { $group: { _id: '$currency', revenue: { $sum: '$grandTotal' }, orders: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);
  return rows.map((row) => ({ currency: row._id, revenue: row.revenue, orders: row.orders }));
}

// @desc    Dashboard overview
// @route   GET /api/v1/admin/stats/overview
const getOverview = asyncHandler(async (req, res) => {
  const threshold = Math.max(parseInt(req.query.lowStockThreshold, 10) || 10, 0);
  const today = startOfToday();
  const last7 = countWindow(7);
  const last30 = countWindow(30);

  const [
    productsTotal,
    productsActive,
    customersTotal,
    ordersTotal,
    pendingOrders,
    lowStockCount,
    revenueAllTime,
    revenueToday,
    revenue7,
    revenue30,
    ordersToday,
    orders7,
    orders30,
    customersToday,
    customers7,
    customers30,
  ] = await Promise.all([
    Product.countDocuments({}),
    Product.countDocuments({ active: true }),
    User.countDocuments({ role: 'user' }),
    Order.countDocuments({}),
    Order.countDocuments({ status: 'pending' }),
    Product.countDocuments({ active: true, stock: { $lte: threshold } }),
    revenueByCurrency(),
    revenueByCurrency({ orderedAt: { $gte: today } }),
    revenueByCurrency({ orderedAt: { $gte: last7 } }),
    revenueByCurrency({ orderedAt: { $gte: last30 } }),
    Order.countDocuments({ orderedAt: { $gte: today } }),
    Order.countDocuments({ orderedAt: { $gte: last7 } }),
    Order.countDocuments({ orderedAt: { $gte: last30 } }),
    User.countDocuments({ role: 'user', createdAt: { $gte: today } }),
    User.countDocuments({ role: 'user', createdAt: { $gte: last7 } }),
    User.countDocuments({ role: 'user', createdAt: { $gte: last30 } }),
  ]);

  res.json({
    status: 'success',
    data: {
      products: { total: productsTotal, active: productsActive, lowStock: lowStockCount },
      customers: { total: customersTotal, today: customersToday, last7Days: customers7, last30Days: customers30 },
      orders: { total: ordersTotal, pending: pendingOrders, today: ordersToday, last7Days: orders7, last30Days: orders30 },
      revenue: {
        allTime: revenueAllTime,
        today: revenueToday,
        last7Days: revenue7,
        last30Days: revenue30,
      },
      thresholds: { lowStock: threshold },
    },
  });
});

// @desc    Sales time series
// @route   GET /api/v1/admin/stats/sales?granularity=day|week|month&days=30
const getSales = asyncHandler(async (req, res) => {
  const granularity = ['day', 'week', 'month'].includes(req.query.granularity) ? req.query.granularity : 'day';
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 366);
  const from = req.query.from ? parseDate(req.query.from) : countWindow(days);
  const to = req.query.to ? parseDate(req.query.to) : new Date();

  if (!from || !to) {
    return res.status(400).json({ status: 'error', message: 'Invalid from/to date' });
  }

  const format = granularity === 'month' ? '%Y-%m' : granularity === 'week' ? '%G-W%V' : '%Y-%m-%d';

  const rows = await Order.aggregate([
    { $match: { ...REVENUE_MATCH, orderedAt: { $gte: from, $lte: to } } },
    {
      $group: {
        _id: {
          date: { $dateToString: { format, date: '$orderedAt' } },
          currency: '$currency',
        },
        orders: { $sum: 1 },
        revenue: { $sum: '$grandTotal' },
      },
    },
    { $sort: { '_id.date': 1, '_id.currency': 1 } },
  ]);

  res.json({
    status: 'success',
    granularity,
    from,
    to,
    count: rows.length,
    data: rows.map((row) => ({
      date: row._id.date,
      currency: row._id.currency,
      orders: row.orders,
      revenue: row.revenue,
    })),
  });
});

// @desc    Top selling products
// @route   GET /api/v1/admin/stats/top-products?limit=10
const getTopProducts = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
  const match = { ...REVENUE_MATCH };

  const from = parseDate(req.query.from);
  const to = parseDate(req.query.to);
  if (from || to) {
    match.orderedAt = {};
    if (from) match.orderedAt.$gte = from;
    if (to) match.orderedAt.$lte = to;
  }

  const rows = await Order.aggregate([
    { $match: match },
    { $unwind: '$items' },
    {
      $group: {
        _id: { productId: '$items.productId', currency: '$items.currency' },
        title: { $first: '$items.title' },
        image: { $first: '$items.image' },
        quantity: { $sum: '$items.quantity' },
        revenue: { $sum: { $multiply: ['$items.pricePerItem', '$items.quantity'] } },
      },
    },
    { $sort: { quantity: -1, revenue: -1 } },
    { $limit: limit },
  ]);

  res.json({
    status: 'success',
    count: rows.length,
    data: rows.map((row) => ({
      productId: row._id.productId,
      currency: row._id.currency,
      title: row.title,
      image: row.image,
      quantity: row.quantity,
      revenue: row.revenue,
    })),
  });
});

// @desc    Low stock products
// @route   GET /api/v1/admin/stats/low-stock?threshold=10
const getLowStock = asyncHandler(async (req, res) => {
  const threshold = Math.max(parseInt(req.query.threshold, 10) || 10, 0);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);

  const products = await Product.find({ active: true, stock: { $lte: threshold } })
    .select('id slug title category brand stock image price')
    .sort({ stock: 1 })
    .limit(limit);

  res.json({ status: 'success', threshold, count: products.length, data: products });
});

// @desc    Recent orders
// @route   GET /api/v1/admin/stats/recent-orders?limit=10
const getRecentOrders = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
  const orders = await Order.find()
    .select('orderId status paymentStatus currency grandTotal items orderedAt')
    .populate('user', 'name email')
    .sort({ orderedAt: -1 })
    .limit(limit);

  res.json({
    status: 'success',
    count: orders.length,
    data: orders.map((order) => ({
      orderId: order.orderId,
      status: order.status,
      paymentStatus: order.paymentStatus,
      currency: order.currency,
      grandTotal: order.grandTotal,
      itemCount: order.items.reduce((total, item) => total + item.quantity, 0),
      user: order.user,
      orderedAt: order.orderedAt,
    })),
  });
});

// @desc    Customer statistics
// @route   GET /api/v1/admin/stats/customers?days=30
const getCustomerStats = asyncHandler(async (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 366);
  const from = countWindow(days);

  const [totalCustomers, newCustomers, byStatus, topCustomers] = await Promise.all([
    User.countDocuments({ role: 'user' }),
    User.countDocuments({ role: 'user', createdAt: { $gte: from } }),
    User.aggregate([{ $match: { role: 'user' } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { ...REVENUE_MATCH, user: { $ne: null } } },
      { $group: { _id: { user: '$user', currency: '$currency' }, orders: { $sum: 1 }, total: { $sum: '$grandTotal' } } },
      { $sort: { total: -1 } },
      { $limit: 10 },
      {
        $lookup: { from: 'users', localField: '_id.user', foreignField: '_id', as: 'user' },
      },
      { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
    ]),
  ]);

  res.json({
    status: 'success',
    data: {
      totalCustomers,
      newCustomers,
      windowDays: days,
      byStatus: byStatus.map((entry) => ({ status: entry._id, count: entry.count })),
      topCustomers: topCustomers.map((entry) => ({
        userId: entry._id.user,
        name: entry.user ? entry.user.name : 'Unknown',
        email: entry.user ? entry.user.email : undefined,
        currency: entry._id.currency,
        orders: entry.orders,
        total: entry.total,
      })),
    },
  });
});

module.exports = {
  getOverview,
  getSales,
  getTopProducts,
  getLowStock,
  getRecentOrders,
  getCustomerStats,
};
