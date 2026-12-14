// Admin product route behavior: validation, archive vs hard delete, stock adjust.

jest.mock('../models/User', () => ({ findById: jest.fn() }));
jest.mock('../models/Product', () => ({
  findById: jest.fn(),
  findOne: jest.fn(),
  find: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
  deleteOne: jest.fn(),
}));
jest.mock('../models/Order', () => ({ countDocuments: jest.fn() }));
jest.mock('../services/inventoryService', () => ({ adjustStock: jest.fn() }));
jest.mock('../utils/audit', () => ({ logAdminAction: jest.fn() }));

const request = require('supertest');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const inventoryService = require('../services/inventoryService');
const adminIndex = require('./adminIndex');
const { buildApp, queryChain, tokenFor } = require('../testing/httpTestApp');

const SECRET = 'admin-product-test-secret';
const admin = { _id: 'admin-1', email: 'admin@example.com', role: 'admin', status: 'active' };
const app = buildApp('/api/v1/admin', adminIndex);

function auth(requestBuilder) {
  return requestBuilder.set('Authorization', `Bearer ${tokenFor(admin._id, SECRET)}`);
}

function makeProduct(overrides = {}) {
  return {
    _id: '507f1f77bcf86cd799439011',
    id: 'prod-1',
    slug: 'prod-1',
    title: 'Product One',
    price: 10,
    stock: 5,
    active: true,
    save: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

beforeAll(() => {
  process.env.JWT_SECRET = SECRET;
});

beforeEach(() => {
  jest.clearAllMocks();
  User.findById.mockResolvedValue(admin);
});

describe('POST /api/v1/admin/products', () => {
  test('rejects missing required fields with the envelope', async () => {
    const response = await auth(request(app).post('/api/v1/admin/products')).send({});
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      status: 'error',
      message: expect.stringMatching(/title/i),
      error: expect.any(String),
    });
    expect(Product.create).not.toHaveBeenCalled();
  });

  test('rejects invalid slug, price, rating, and image references', async () => {
    const response = await auth(request(app).post('/api/v1/admin/products')).send({
      title: 'Bad',
      slug: 'Bad Slug',
      price: -1,
      category: 'Audio',
      rating: 9,
      image: 'javascript:alert(1)',
    });
    expect(response.status).toBe(400);
    expect(Product.create).not.toHaveBeenCalled();
  });

  test('creates a valid product and returns 201', async () => {
    Product.findOne.mockReturnValue(queryChain(null));
    const created = makeProduct({ id: 'new-prod', slug: 'new-prod', title: 'New Product' });
    Product.create.mockResolvedValue(created);

    const response = await auth(request(app).post('/api/v1/admin/products')).send({
      title: 'New Product',
      slug: 'new-prod',
      price: 49.99,
      category: 'Audio',
      stock: 3,
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ status: 'success', data: { id: 'new-prod' } });
    expect(Product.create).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'new-prod', price: 49.99, active: true })
    );
  });

  test('returns 409 when the slug or id already exists', async () => {
    Product.findOne
      .mockReturnValueOnce(queryChain({ _id: 'existing' }))
      .mockReturnValue(queryChain(null));

    const response = await auth(request(app).post('/api/v1/admin/products')).send({
      title: 'Duplicate',
      slug: 'duplicate',
      price: 1,
      category: 'Audio',
    });

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/same id/i);
    expect(Product.create).not.toHaveBeenCalled();
  });
});

describe('DELETE /api/v1/admin/products/:id', () => {
  test('archives by default', async () => {
    const product = makeProduct();
    Product.findById.mockResolvedValue(product);

    const response = await auth(
      request(app).delete(`/api/v1/admin/products/${product._id}`)
    );

    expect(response.status).toBe(200);
    expect(product.active).toBe(false);
    expect(product.save).toHaveBeenCalledTimes(1);
    expect(Product.deleteOne).not.toHaveBeenCalled();
  });

  test('refuses a hard delete when orders reference the product', async () => {
    const product = makeProduct();
    Product.findById.mockResolvedValue(product);
    Order.countDocuments.mockResolvedValue(2);

    const response = await auth(
      request(app).delete(`/api/v1/admin/products/${product._id}?hard=true`)
    );

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/referenced by existing orders/i);
    expect(Product.deleteOne).not.toHaveBeenCalled();
  });

  test('hard deletes an unreferenced product', async () => {
    const product = makeProduct();
    Product.findById.mockResolvedValue(product);
    Order.countDocuments.mockResolvedValue(0);
    Product.deleteOne.mockResolvedValue({ deletedCount: 1 });

    const response = await auth(
      request(app).delete(`/api/v1/admin/products/${product._id}?hard=true`)
    );

    expect(response.status).toBe(200);
    expect(response.body.message).toMatch(/deleted/i);
    expect(Product.deleteOne).toHaveBeenCalledWith({ _id: product._id });
  });
});

describe('POST /api/v1/admin/products/:id/stock', () => {
  test('rejects a zero/non-integer delta', async () => {
    const response = await auth(
      request(app).post('/api/v1/admin/products/prod-1/stock')
    ).send({ delta: 0 });

    expect(response.status).toBe(400);
    expect(inventoryService.adjustStock).not.toHaveBeenCalled();
  });

  test('applies a signed delta through the inventory service', async () => {
    const product = makeProduct({ stock: 10 });
    Product.findOne.mockResolvedValue(product);
    inventoryService.adjustStock.mockResolvedValue({ id: 'prod-1', stock: 7 });

    const response = await auth(
      request(app).post('/api/v1/admin/products/prod-1/stock')
    ).send({ delta: -3, reason: 'damaged' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'success', data: { id: 'prod-1', stock: 7 } });
    expect(inventoryService.adjustStock).toHaveBeenCalledWith(
      product,
      -3,
      expect.objectContaining({ actor: admin._id, reason: 'damaged' })
    );
  });
});
