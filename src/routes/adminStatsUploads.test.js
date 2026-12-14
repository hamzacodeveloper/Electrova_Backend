// Admin stats aggregation shape + upload pipeline (Cloudinary mocked).

jest.mock('../models/User', () => ({
  findById: jest.fn(),
  countDocuments: jest.fn(),
  aggregate: jest.fn(),
}));
jest.mock('../models/Product', () => ({
  countDocuments: jest.fn(),
  find: jest.fn(),
}));
jest.mock('../models/Order', () => ({
  countDocuments: jest.fn(),
  aggregate: jest.fn(),
  find: jest.fn(),
}));
jest.mock('../config/cloudinary', () => ({
  uploadImage: jest.fn(),
  deleteImage: jest.fn(),
}));
jest.mock('../utils/audit', () => ({ logAdminAction: jest.fn() }));

const request = require('supertest');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const cloudinary = require('../config/cloudinary');
const adminIndex = require('./adminIndex');
const { buildApp, tokenFor } = require('../testing/httpTestApp');

const SECRET = 'admin-stats-upload-test-secret';
const admin = {
  _id: 'admin-1',
  email: 'admin@example.com',
  role: 'admin',
  status: 'active',
};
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

describe('GET /api/v1/admin/stats', () => {
  test('overview groups revenue by currency and reports counts', async () => {
    Product.countDocuments.mockResolvedValue(5);
    User.countDocuments.mockResolvedValue(3);
    Order.countDocuments.mockResolvedValue(2);
    Order.aggregate.mockResolvedValue([{ _id: 'USD', revenue: 100, orders: 2 }]);

    const response = await auth(request(app).get('/api/v1/admin/stats/overview'));

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      products: { total: 5, active: 5, lowStock: 5 },
      customers: { total: 3 },
      orders: { total: 2 },
      revenue: {
        allTime: [{ currency: 'USD', revenue: 100, orders: 2 }],
      },
    });
  });

  test('sales rejects an invalid from date and clamps days', async () => {
    const invalid = await auth(
      request(app).get('/api/v1/admin/stats/sales?from=not-a-date')
    );
    expect(invalid.status).toBe(400);

    Order.aggregate.mockResolvedValue([]);
    const valid = await auth(
      request(app).get('/api/v1/admin/stats/sales?days=9999')
    );
    expect(valid.status).toBe(200);
    expect(valid.body).toMatchObject({ status: 'success', data: [] });
  });
});

describe('POST /api/v1/admin/uploads/image', () => {
  test('requires a file and rejects unsupported MIME types', async () => {
    const missing = await auth(request(app).post('/api/v1/admin/uploads/image'));
    expect(missing.status).toBe(400);
    expect(missing.body.message).toMatch(/no image file/i);

    const wrongType = await auth(request(app).post('/api/v1/admin/uploads/image')).attach(
      'image',
      Buffer.from('plain text'),
      { filename: 'note.txt', contentType: 'text/plain' }
    );
    expect(wrongType.status).toBe(400);
    expect(wrongType.body.message).toMatch(/unsupported file type/i);
    expect(cloudinary.uploadImage).not.toHaveBeenCalled();
  });

  test('uploads a valid image into a sanitized folder', async () => {
    cloudinary.uploadImage.mockResolvedValue({
      url: 'https://cdn.example.com/image.png',
      publicId: 'electrova/banners/image',
      bytes: 1234,
    });

    const response = await auth(request(app).post('/api/v1/admin/uploads/image'))
      .field('folder', 'Banners!')
      .attach('image', Buffer.from('fake-png'), {
        filename: 'image.png',
        contentType: 'image/png',
      });

    expect(response.status).toBe(201);
    expect(cloudinary.uploadImage).toHaveBeenCalledWith(
      expect.any(Buffer),
      { folder: 'electrova/banners' }
    );
    expect(response.body).toMatchObject({
      status: 'success',
      data: { publicId: 'electrova/banners/image' },
    });
  });
});

describe('DELETE /api/v1/admin/uploads/image', () => {
  test('deletes by publicId', async () => {
    cloudinary.deleteImage.mockResolvedValue({ result: 'ok' });

    const response = await auth(request(app).delete('/api/v1/admin/uploads/image')).send({
      publicId: 'electrova/products/image',
    });

    expect(response.status).toBe(200);
    expect(cloudinary.deleteImage).toHaveBeenCalledWith('electrova/products/image');
    expect(response.body).toMatchObject({ status: 'success', data: { publicId: 'electrova/products/image' } });
  });
});
