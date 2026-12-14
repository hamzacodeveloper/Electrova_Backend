// Admin order transitions, cancellation, and refunds (with stock restoration).

jest.mock('../models/User', () => ({ findById: jest.fn() }));
jest.mock('../models/Order', () => ({
  findById: jest.fn(),
  findOne: jest.fn(),
  find: jest.fn(),
  countDocuments: jest.fn(),
}));
jest.mock('../services/inventoryService', () => ({
  restoreOrderStock: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../utils/audit', () => ({ logAdminAction: jest.fn() }));

const request = require('supertest');
const User = require('../models/User');
const Order = require('../models/Order');
const inventoryService = require('../services/inventoryService');
const adminIndex = require('./adminIndex');
const { buildApp, queryChain, tokenFor } = require('../testing/httpTestApp');

const SECRET = 'admin-order-test-secret';
const admin = { _id: 'admin-1', email: 'admin@example.com', role: 'admin', status: 'active' };
const app = buildApp('/api/v1/admin', adminIndex);

function makeOrder(overrides = {}) {
  const order = {
    _id: '507f1f77bcf86cd799439011',
    orderId: 'ORD-1001',
    status: 'confirmed',
    paymentStatus: 'pending',
    paymentMethod: 'cod',
    currency: 'USD',
    grandTotal: 199,
    items: [{ quantity: 2, title: 'Item' }],
    user: { name: 'Customer', email: 'user@example.com' },
    orderedAt: new Date(),
    createdAt: new Date(),
    save: jest.fn().mockResolvedValue(undefined),
    populate: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
  return order;
}

function auth(requestBuilder) {
  return requestBuilder.set('Authorization', `Bearer ${tokenFor(admin._id, SECRET)}`);
}

beforeAll(() => {
  process.env.JWT_SECRET = SECRET;
});

beforeEach(() => {
  jest.clearAllMocks();
  User.findById.mockResolvedValue(admin);
  inventoryService.restoreOrderStock.mockResolvedValue(undefined);
});

describe('PUT /api/v1/admin/orders/:id/status', () => {
  test('rejects an unknown status', async () => {
    const response = await auth(
      request(app).put('/api/v1/admin/orders/ORD-1001/status')
    ).send({ status: 'teleported' });

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/status must be one of/i);
  });

  test('rejects an invalid transition', async () => {
    const order = makeOrder({ status: 'pending' });
    Order.findOne.mockResolvedValue(order);

    const response = await auth(
      request(app).put('/api/v1/admin/orders/ORD-1001/status')
    ).send({ status: 'shipped' });

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/invalid transition/i);
    expect(order.save).not.toHaveBeenCalled();
  });

  test('rejects a same-status update', async () => {
    const order = makeOrder({ status: 'processing' });
    Order.findOne.mockResolvedValue(order);

    const response = await auth(
      request(app).put('/api/v1/admin/orders/ORD-1001/status')
    ).send({ status: 'processing' });

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/already/i);
  });

  test('applies a valid transition without touching inventory', async () => {
    const order = makeOrder({ status: 'processing' });
    Order.findOne.mockResolvedValue(order);

    const response = await auth(
      request(app).put('/api/v1/admin/orders/ORD-1001/status')
    ).send({ status: 'shipped' });

    expect(response.status).toBe(200);
    expect(order.status).toBe('shipped');
    expect(order.save).toHaveBeenCalledTimes(1);
    expect(inventoryService.restoreOrderStock).not.toHaveBeenCalled();
  });
});

describe('POST /api/v1/admin/orders/:id/cancel', () => {
  test.each(['delivered', 'cancelled'])('refuses to cancel a %s order', async (status) => {
    Order.findOne.mockResolvedValue(makeOrder({ status }));

    const response = await auth(
      request(app).post('/api/v1/admin/orders/ORD-1001/cancel')
    ).send({});

    expect(response.status).toBe(400);
    expect(inventoryService.restoreOrderStock).not.toHaveBeenCalled();
  });

  test('cancels an active order and restores stock once', async () => {
    const order = makeOrder({ status: 'processing' });
    Order.findOne.mockResolvedValue(order);

    const response = await auth(
      request(app).post('/api/v1/admin/orders/ORD-1001/cancel')
    ).send({ reason: 'Customer request' });

    expect(response.status).toBe(200);
    expect(order.status).toBe('cancelled');
    expect(inventoryService.restoreOrderStock).toHaveBeenCalledTimes(1);
    expect(inventoryService.restoreOrderStock).toHaveBeenCalledWith(
      order,
      expect.objectContaining({ actor: admin._id, reason: 'Customer request' })
    );
  });
});

describe('POST /api/v1/admin/orders/:id/refund', () => {
  test('refuses to refund an unpaid order', async () => {
    Order.findOne.mockResolvedValue(makeOrder({ paymentStatus: 'pending' }));

    const response = await auth(
      request(app).post('/api/v1/admin/orders/ORD-1001/refund')
    ).send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/only paid orders/i);
    expect(inventoryService.restoreOrderStock).not.toHaveBeenCalled();
  });

  test('refunds a paid order and restores stock', async () => {
    const order = makeOrder({ paymentStatus: 'paid' });
    Order.findOne.mockResolvedValue(order);

    const response = await auth(
      request(app).post('/api/v1/admin/orders/ORD-1001/refund')
    ).send({ reason: 'Returned' });

    expect(response.status).toBe(200);
    expect(order.paymentStatus).toBe('refunded');
    expect(inventoryService.restoreOrderStock).toHaveBeenCalledWith(
      order,
      expect.objectContaining({ reason: 'Returned' })
    );
  });
});

describe('GET /api/v1/admin/orders', () => {
  test('validates status filters and returns the paged envelope', async () => {
    const bad = await auth(request(app).get('/api/v1/admin/orders?status=nope'));
    expect(bad.status).toBe(400);

    const order = makeOrder({ status: 'shipped' });
    Order.find.mockReturnValue(queryChain([order]));
    Order.countDocuments.mockResolvedValue(1);

    const response = await auth(
      request(app).get('/api/v1/admin/orders?status=shipped')
    );

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'success',
      count: 1,
      total: 1,
      data: [expect.objectContaining({ orderId: 'ORD-1001', itemCount: 2 })],
    });
  });
});
