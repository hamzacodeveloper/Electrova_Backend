// Admin authorization matrix: every /api/v1/admin/* route must reject missing,
// invalid, non-admin, and inactive tokens with the standard error envelope.

jest.mock('../models/User', () => ({
  findById: jest.fn(),
  find: jest.fn(),
  countDocuments: jest.fn(),
  aggregate: jest.fn(),
}));
jest.mock('../models/Product', () => ({
  find: jest.fn(),
  countDocuments: jest.fn(),
}));
jest.mock('../utils/audit', () => ({ logAdminAction: jest.fn() }));

const request = require('supertest');
const User = require('../models/User');
const Product = require('../models/Product');
const adminIndex = require('./adminIndex');
const { buildApp, queryChain, tokenFor } = require('../testing/httpTestApp');

const SECRET = 'admin-authz-test-secret';
const admin = {
  _id: 'admin-1',
  name: 'Admin',
  email: 'admin@example.com',
  role: 'admin',
  status: 'active',
};
const customer = {
  _id: 'user-1',
  name: 'Customer',
  email: 'user@example.com',
  role: 'user',
  status: 'active',
};

const app = buildApp('/api/v1/admin', adminIndex);

beforeAll(() => {
  process.env.JWT_SECRET = SECRET;
});

beforeEach(() => {
  jest.clearAllMocks();
  User.findById.mockImplementation((id) => {
    if (id === admin._id) return Promise.resolve(admin);
    if (id === customer._id) return Promise.resolve(customer);
    if (id === 'inactive-admin') {
      return Promise.resolve({ ...admin, _id: 'inactive-admin', status: 'inactive' });
    }
    return Promise.resolve(null);
  });
});

describe('admin route authorization', () => {
  const protectedRoutes = [
    ['get', '/api/v1/admin/products'],
    ['get', '/api/v1/admin/orders'],
    ['get', '/api/v1/admin/users'],
    ['get', '/api/v1/admin/coupons'],
    ['get', '/api/v1/admin/stats/overview'],
    ['get', '/api/v1/admin/inventory/logs'],
    ['get', '/api/v1/admin/audit-logs'],
  ];

  test.each(protectedRoutes)('%s %s requires a token', async (method, path) => {
    const response = await request(app)[method](path);
    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      status: 'error',
      message: expect.any(String),
      error: expect.any(String),
    });
  });

  test.each(protectedRoutes)('%s %s rejects a customer token', async (method, path) => {
    const response = await request(app)
      [method](path)
      .set('Authorization', `Bearer ${tokenFor(customer._id, SECRET)}`);
    expect(response.status).toBe(403);
    expect(response.body.status).toBe('error');
  });

  test('rejects malformed and inactive-admin tokens', async () => {
    const malformed = await request(app)
      .get('/api/v1/admin/products')
      .set('Authorization', 'Bearer not-a-jwt');
    const inactive = await request(app)
      .get('/api/v1/admin/products')
      .set('Authorization', `Bearer ${tokenFor('inactive-admin', SECRET)}`);

    expect(malformed.status).toBe(401);
    expect(inactive.status).toBe(401);
  });

  test('admin token reaches the products controller with the list envelope', async () => {
    Product.find.mockReturnValue(queryChain([]));
    Product.countDocuments.mockResolvedValue(0);

    const response = await request(app)
      .get('/api/v1/admin/products')
      .set('Authorization', `Bearer ${tokenFor(admin._id, SECRET)}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'success',
      count: 0,
      total: 0,
      page: 1,
      limit: expect.any(Number),
      data: [],
    });
  });

  test('admin user list never exposes password or reset-token fields', async () => {
    const unsafeUser = {
      _id: 'user-1',
      name: 'Customer',
      email: 'user@example.com',
      role: 'user',
      status: 'active',
      verified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      password: 'bcrypt-hash',
      passwordResetToken: 'reset-hash',
      passwordResetExpires: new Date(),
    };
    User.find.mockReturnValue(queryChain([unsafeUser]));
    User.countDocuments.mockResolvedValue(1);

    const response = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${tokenFor(admin._id, SECRET)}`);

    expect(response.status).toBe(200);
    expect(response.body.data[0]).toMatchObject({
      id: 'user-1',
      email: 'user@example.com',
    });
    expect(response.body.data[0]).not.toHaveProperty('password');
    expect(JSON.stringify(response.body)).not.toMatch(/password|reset-hash/i);
  });
});
