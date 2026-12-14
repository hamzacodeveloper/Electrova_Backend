// Admin category/brand/banner route behavior: archive-with-products guard and
// validation. Covers the taxonomy endpoints the admin UI depends on.

jest.mock('../models/User', () => ({ findById: jest.fn() }));
jest.mock('../models/Product', () => ({ countDocuments: jest.fn(), find: jest.fn() }));
jest.mock('../models/Category', () => ({
  findOne: jest.fn(),
  findById: jest.fn(),
  find: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
  deleteOne: jest.fn(),
  aggregate: jest.fn(),
}));
jest.mock('../models/Brand', () => ({
  findOne: jest.fn(),
  findById: jest.fn(),
  find: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
  deleteOne: jest.fn(),
}));
jest.mock('../models/Banner', () => ({
  findOne: jest.fn(),
  findById: jest.fn(),
  find: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
  deleteOne: jest.fn(),
}));
jest.mock('../utils/audit', () => ({ logAdminAction: jest.fn() }));

const request = require('supertest');
const User = require('../models/User');
const Product = require('../models/Product');
const Category = require('../models/Category');
const adminIndex = require('./adminIndex');
const { buildApp, queryChain, tokenFor } = require('../testing/httpTestApp');

const SECRET = 'admin-taxonomy-test-secret';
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

describe('POST /api/v1/admin/categories', () => {
  test('validates name, slug, and image references', async () => {
    const response = await auth(request(app).post('/api/v1/admin/categories')).send({
      name: '',
      slug: 'Bad Slug',
      image: 'javascript:alert(1)',
    });

    expect(response.status).toBe(400);
    expect(Category.create).not.toHaveBeenCalled();
  });

  test('creates a normalized category', async () => {
    Category.findOne.mockReturnValue(queryChain(null));
    Category.create.mockResolvedValue({ _id: 'cat-1', name: 'Audio', slug: 'audio', active: true });

    const response = await auth(request(app).post('/api/v1/admin/categories')).send({
      name: 'Audio',
      slug: 'audio',
    });

    expect(response.status).toBe(201);
    expect(Category.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Audio', slug: 'audio', active: true })
    );
  });
});

describe('DELETE /api/v1/admin/categories/:id', () => {
  test('blocks archiving a category that still has products', async () => {
    Category.findOne.mockResolvedValue({
      _id: 'cat-1',
      name: 'Audio',
      slug: 'audio',
      active: true,
      save: jest.fn(),
    });
    Product.countDocuments.mockResolvedValue(4);

    const response = await auth(request(app).delete('/api/v1/admin/categories/audio'));

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/4 product/i);
    expect(Category.deleteOne).not.toHaveBeenCalled();
  });

  test('allows force-archiving a category with products', async () => {
    const category = {
      _id: 'cat-1',
      name: 'Audio',
      slug: 'audio',
      active: true,
      save: jest.fn().mockResolvedValue(undefined),
    };
    Category.findOne.mockResolvedValue(category);
    Product.countDocuments.mockResolvedValue(4);

    const response = await auth(
      request(app).delete('/api/v1/admin/categories/audio?force=true')
    );

    expect(response.status).toBe(200);
    expect(category.active).toBe(false);
    expect(category.save).toHaveBeenCalledTimes(1);
  });

  test('returns 404 for an unknown category', async () => {
    Category.findOne.mockResolvedValue(null);
    Product.countDocuments.mockResolvedValue(0);

    const response = await auth(request(app).delete('/api/v1/admin/categories/missing'));
    expect(response.status).toBe(404);
  });
});
