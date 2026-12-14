// Admin order management controller
// Routes: /api/v1/admin/orders
// NOTE: inventory deduction/restoration (#60) lands in Phase 2 (P2-01).
// Until then, cancel/refund update order state only.

const asyncHandler = require('express-async-handler');
const Order = require('../models/Order');
const {
  paginationFromQuery,
  sortFromQuery,
  escapeRegex,
  isNonEmptyString,
  isValidObjectId,
  parseDate,
} = require('../utils/validation');
const { logAdminAction } = require('../utils/audit');
const inventoryService = require('../services/inventoryService');

const STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

const TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

async function findOrderByRef(ref) {
  if (!isNonEmptyString(ref)) return null;
  if (isValidObjectId(ref)) {
    const byId = await Order.findById(ref);
    if (byId) return byId;
  }
  return Order.findOne({ orderId: String(ref) });
}

function orderSummary(order) {
  return {
    id: order._id,
    orderId: order.orderId,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    currency: order.currency,
    grandTotal: order.grandTotal,
    itemCount: order.items.reduce((total, item) => total + item.quantity, 0),
    user: order.user,
    orderedAt: order.orderedAt,
    createdAt: order.createdAt,
  };
}

const listOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginationFromQuery(req.query);
  const filter = {};

  if (isNonEmptyString(req.query.status)) {
    if (!STATUSES.includes(req.query.status)) {
      return res.status(400).json({ status: 'error', message: `status must be one of: ${STATUSES.join(', ')}` });
    }
    filter.status = req.query.status;
  }
  if (isNonEmptyString(req.query.paymentStatus)) {
    if (!PAYMENT_STATUSES.includes(req.query.paymentStatus)) {
      return res.status(400).json({ status: 'error', message: `paymentStatus must be one of: ${PAYMENT_STATUSES.join(', ')}` });
    }
    filter.paymentStatus = req.query.paymentStatus;
  }
  if (isNonEmptyString(req.query.currency)) filter.currency = req.query.currency;
  if (isNonEmptyString(req.query.user) && isValidObjectId(req.query.user)) filter.user = req.query.user;

  if (isNonEmptyString(req.query.q)) {
    const regex = new RegExp(escapeRegex(req.query.q.trim()), 'i');
    filter.$or = [{ orderId: regex }, { 'items.title': regex }];
  }

  const from = parseDate(req.query.from);
  const to = parseDate(req.query.to);
  if (from || to) {
    filter.orderedAt = {};
    if (from) filter.orderedAt.$gte = from;
    if (to) filter.orderedAt.$lte = to;
  }

  const sort = sortFromQuery(req.query.sort, ['orderedAt', 'createdAt', 'grandTotal', 'status'], { orderedAt: -1 });

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .select('orderId status paymentStatus paymentMethod currency grandTotal items user orderedAt createdAt')
      .populate('user', 'name email')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Order.countDocuments(filter),
  ]);

  res.json({
    status: 'success',
    count: orders.length,
    total,
    page,
    limit,
    data: orders.map(orderSummary),
  });
});

const getOrder = asyncHandler(async (req, res) => {
  const order = await findOrderByRef(req.params.id);
  if (!order) return res.status(404).json({ status: 'error', message: 'Order not found' });
  await order.populate('user', 'name email');
  await order.populate('items.product', 'id slug title image active stock');
  res.json({ status: 'success', data: order });
});

const updateStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!STATUSES.includes(status)) {
    return res.status(400).json({ status: 'error', message: `status must be one of: ${STATUSES.join(', ')}` });
  }

  const order = await findOrderByRef(req.params.id);
  if (!order) return res.status(404).json({ status: 'error', message: 'Order not found' });

  if (order.status === status) {
    return res.status(400).json({ status: 'error', message: `Order is already ${status}` });
  }
  const allowed = TRANSITIONS[order.status] || [];
  if (!allowed.includes(status)) {
    return res.status(400).json({
      status: 'error',
      message: `Invalid transition from ${order.status} to ${status}. Allowed: ${allowed.join(', ') || 'none'}`,
    });
  }

  const previousStatus = order.status;
  order.status = status;
  order.updatedAt = new Date();
  await order.save();

  if (status === 'cancelled') {
    await inventoryService.restoreOrderStock(order, {
      actor: req.user._id,
      reason: 'Admin cancelled order',
    });
  }

  await logAdminAction(req, {
    action: 'order.status',
    entity: 'Order',
    entityId: order.orderId,
    before: { status: previousStatus },
    after: { status },
    meta: { note: req.body.note },
  });

  res.json({ status: 'success', data: orderSummary(order) });
});

const updatePaymentStatus = asyncHandler(async (req, res) => {
  const { paymentStatus } = req.body;
  if (!PAYMENT_STATUSES.includes(paymentStatus)) {
    return res.status(400).json({ status: 'error', message: `paymentStatus must be one of: ${PAYMENT_STATUSES.join(', ')}` });
  }

  const order = await findOrderByRef(req.params.id);
  if (!order) return res.status(404).json({ status: 'error', message: 'Order not found' });

  if (order.paymentStatus === paymentStatus) {
    return res.status(400).json({ status: 'error', message: `Payment status is already ${paymentStatus}` });
  }

  const previous = order.paymentStatus;
  order.paymentStatus = paymentStatus;
  order.updatedAt = new Date();
  await order.save();

  await logAdminAction(req, {
    action: 'order.payment_status',
    entity: 'Order',
    entityId: order.orderId,
    before: { paymentStatus: previous },
    after: { paymentStatus },
  });

  res.json({ status: 'success', data: orderSummary(order) });
});

const updateTracking = asyncHandler(async (req, res) => {
  const order = await findOrderByRef(req.params.id);
  if (!order) return res.status(404).json({ status: 'error', message: 'Order not found' });

  const before = { tracking: order.tracking, estimatedDelivery: order.estimatedDelivery, adminNotes: order.adminNotes };

  const tracking = {};
  if (req.body.carrier !== undefined) tracking.carrier = req.body.carrier;
  if (req.body.trackingNumber !== undefined) tracking.trackingNumber = req.body.trackingNumber;
  if (req.body.trackingUrl !== undefined) tracking.trackingUrl = req.body.trackingUrl;

  order.tracking = { ...(order.tracking || {}), ...tracking };
  if (req.body.estimatedDelivery !== undefined) {
    const parsed = parseDate(req.body.estimatedDelivery);
    if (req.body.estimatedDelivery && !parsed) {
      return res.status(400).json({ status: 'error', message: 'estimatedDelivery is not a valid date' });
    }
    order.estimatedDelivery = parsed;
  }
  if (req.body.adminNotes !== undefined) order.adminNotes = req.body.adminNotes;
  order.updatedAt = new Date();
  await order.save();

  await logAdminAction(req, {
    action: 'order.tracking',
    entity: 'Order',
    entityId: order.orderId,
    before,
    after: { tracking: order.tracking, estimatedDelivery: order.estimatedDelivery, adminNotes: order.adminNotes },
  });

  res.json({ status: 'success', data: order });
});

const cancelOrder = asyncHandler(async (req, res) => {
  const order = await findOrderByRef(req.params.id);
  if (!order) return res.status(404).json({ status: 'error', message: 'Order not found' });

  if (['delivered', 'cancelled'].includes(order.status)) {
    return res.status(400).json({ status: 'error', message: `Cannot cancel an order that is ${order.status}` });
  }

  const previousStatus = order.status;
  order.status = 'cancelled';
  order.updatedAt = new Date();
  await order.save();

  await inventoryService.restoreOrderStock(order, {
    actor: req.user._id,
    reason: req.body.reason || 'Admin cancelled order',
  });

  await logAdminAction(req, {
    action: 'order.cancel',
    entity: 'Order',
    entityId: order.orderId,
    before: { status: previousStatus },
    after: { status: 'cancelled' },
    meta: { reason: req.body.reason },
  });

  res.json({ status: 'success', data: orderSummary(order) });
});

const refundOrder = asyncHandler(async (req, res) => {
  const order = await findOrderByRef(req.params.id);
  if (!order) return res.status(404).json({ status: 'error', message: 'Order not found' });

  if (order.paymentStatus !== 'paid') {
    return res.status(400).json({ status: 'error', message: `Only paid orders can be refunded (current: ${order.paymentStatus})` });
  }

  order.paymentStatus = 'refunded';
  order.updatedAt = new Date();
  await order.save();

  // Inventory is returned when an order is refunded (idempotent).
  await inventoryService.restoreOrderStock(order, {
    actor: req.user._id,
    reason: req.body.reason || 'Order refunded',
  });

  await logAdminAction(req, {
    action: 'order.refund',
    entity: 'Order',
    entityId: order.orderId,
    before: { paymentStatus: 'paid' },
    after: { paymentStatus: 'refunded' },
    meta: { reason: req.body.reason },
  });

  res.json({ status: 'success', data: orderSummary(order) });
});

module.exports = {
  listOrders,
  getOrder,
  updateStatus,
  updatePaymentStatus,
  updateTracking,
  cancelOrder,
  refundOrder,
};
