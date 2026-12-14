// Admin coupon validation matrix, duplicate handling, and archive/delete rules.

jest.mock('../models/User', () => ({ findById: jest.fn() }));
jest.mock('../models/Coupon', () => ({
  findById: jest.fn(),
  findOne: jest.fn(),
  find: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
  deleteOne: jest.fn(),
}));
jest.mock('../models/CouponRedemption', () => ({ countDocuments: jest.fn() }));
jest.mock('../utils/audit', () => ({ logAdminAction: jest.fn() }));

const request = require('supertest');
const User = require('../models/User');
const Coupon = require('../models/Coupon');
const CouponRedemption = require('../models/CouponRedemption');
const adminIndex = require('./adminIndex');
const { buildApp, queryChain, tokenFor } = require('../testing/httpTestApp');

const SECRET = 'admin-coupon-test-secret';
const admin = { _id: 'admin-1', email: 'admin@example.com', role: 'admin', status: 'active' };
const app = buildApp('/api/v1/admin', adminIndex);

function auth(requestBuilder) {
  return requestBuilder.set('Authorization', `Bearer ${tokenFor(admin._id, SECRET)}`);
}

beforeAll(() => {
  process.env.JWT_SECRET = SECRET;
});

beforeEach(() => {
  jest.clearAllMocks();
  User.findById.mockResolvedValue(admin);
});

describe('POST /api/v1/admin/coupons validation', () => {
  const invalidBodies = [
    ['missing code', { type: 'percentage', value: 10 }],
    ['short code', { code: 'AB', type: 'percentage', value: 10 }],
    ['illegal code characters', { code: 'BAD CODE', type: 'percentage', value: 10 }],
    ['unknown type', { code: 'SAVE10', type: 'bogus' }],
    ['percentage above 100', { code: 'SAVE10', type: 'percentage', value: 150 }],
    ['negative fixed value', { code: 'SAVE10', type: 'fixed', value: -5 }],
    ['unsupported currency', { code: 'SAVE10', type: 'fixed', value: 5, currency: 'EUR' }],
    ['fractional usage limit', { code: 'SAVE10', type: 'fixed', value: 5, usageLimit: 1.5 }],
    [
      'end date before start date',
      {
        code: 'SAVE10',
        type: 'fixed',
        value: 5,
        startDate: '2026-06-01',
        endDate: '2026-05-01',
      },
    ],
    ['invalid end date', { code: 'SAVE10', type: 'fixed', value: 5, endDate: 'not-a-date' }],
  ];

  test.each(invalidBodies)('rejects %s', async (_, body) => {
    const response = await auth(request(app).post('/api/v1/admin/coupons')).send(body);
    expect(response.status).toBe(400);
    expect(response.body.status).toBe('error');
    expect(Coupon.create).not.toHaveBeenCalled();
  });

  test('creates a normalized coupon', async () => {
    Coupon.findOne.mockReturnValue(queryChain(null));
    const created = {
      _id: 'coupon-1',
      code: 'SAVE10',
      type: 'percentage',
      value: 10,
      active: true,
    };
    Coupon.create.mockResolvedValue(created);

    const response = await auth(request(app).post('/api/v1/admin/coupons')).send({
      code: 'save10',
      type: 'percentage',
      value: 10,
    });

    expect(response.status).toBe(201);
    expect(Coupon.create).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'SAVE10', type: 'percentage', value: 10 })
    );
    expect(response.body).toMatchObject({ status: 'success', data: { code: 'SAVE10' } });
  });

  test('returns 409 for an existing code', async () => {
    Coupon.findOne.mockReturnValue(queryChain({ _id: 'coupon-existing' }));

    const response = await auth(request(app).post('/api/v1/admin/coupons')).send({
      code: 'SAVE10',
      type: 'percentage',
      value: 10,
    });

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/same code/i);
    expect(Coupon.create).not.toHaveBeenCalled();
  });
});

describe('PUT /api/v1/admin/coupons/:id', () => {
  test('refuses to lower usageLimit below the used count', async () => {
    Coupon.findOne.mockResolvedValue({
      _id: 'coupon-1',
      code: 'SAVE10',
      type: 'fixed',
      value: 5,
      usedCount: 7,
      active: true,
      save: jest.fn(),
    });

    const response = await auth(
      request(app).put('/api/v1/admin/coupons/SAVE10')
    ).send({ usageLimit: 3 });

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/cannot be lower/i);
  });
});

describe('DELETE /api/v1/admin/coupons/:id', () => {
  test('archives by default', async () => {
    const coupon = {
      _id: 'coupon-1',
      code: 'SAVE10',
      active: true,
      save: jest.fn().mockResolvedValue(undefined),
    };
    Coupon.findOne.mockResolvedValue(coupon);
    CouponRedemption.countDocuments.mockResolvedValue(0);

    const response = await auth(request(app).delete('/api/v1/admin/coupons/SAVE10'));

    expect(response.status).toBe(200);
    expect(coupon.active).toBe(false);
    expect(Coupon.deleteOne).not.toHaveBeenCalled();
  });

  test('refuses a hard delete when redemptions exist', async () => {
    Coupon.findOne.mockResolvedValue({ _id: 'coupon-1', code: 'SAVE10' });
    CouponRedemption.countDocuments.mockResolvedValue(4);

    const response = await auth(
      request(app).delete('/api/v1/admin/coupons/SAVE10?hard=true')
    );

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/redemptions/i);
    expect(Coupon.deleteOne).not.toHaveBeenCalled();
  });
});
