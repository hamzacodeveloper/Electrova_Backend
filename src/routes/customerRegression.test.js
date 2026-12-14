// Customer-facing regression tests for #53/#54/#55/#56 behavior over HTTP.

jest.mock('../models/User', () => ({ findById: jest.fn() }));
jest.mock('../models/Product', () => ({
  findOne: jest.fn(),
  findById: jest.fn(),
  findByIdAndUpdate: jest.fn(),
}));
jest.mock('../models/Cart', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
  findOneAndDelete: jest.fn(),
}));
jest.mock('../models/Wishlist', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
}));
jest.mock('../models/Review', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
}));

const express = require('express');
const request = require('supertest');
const User = require('../models/User');
const Product = require('../models/Product');
const Cart = require('../models/Cart');
const Wishlist = require('../models/Wishlist');
const Review = require('../models/Review');
const cartRoutes = require('./cartRoutes');
const wishlistRoutes = require('./wishlistRoutes');
const reviewRoutes = require('./reviewRoutes');
const { tokenFor } = require('../testing/httpTestApp');

const SECRET = 'customer-regression-test-secret';
const customer = { _id: 'user-1', name: 'Customer', email: 'user@example.com', role: 'user', status: 'active' };
const product = { _id: '507f1f77bcf86cd799439011', id: 'prod-1', title: 'Product', image: '/p.png', active: true };

function makeCart(overrides = {}) {
  return {
    _id: 'cart-1',
    items: [],
    populate: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

const app = express();
app.use(express.json());
app.use((req, res, next) => {
  req.sessionId = req.get('x-session-id');
  next();
});
app.use('/api/v1/cart', cartRoutes);
app.use('/api/v1/wishlist', wishlistRoutes);
app.use('/api/v1/reviews', reviewRoutes);
app.use((err, req, res, next) => {
  res.status(err.statusCode || 500).json({ status: 'error', message: err.message });
});

beforeAll(() => {
  process.env.JWT_SECRET = SECRET;
});

beforeEach(() => {
  jest.clearAllMocks();
  User.findById.mockResolvedValue(customer);
});

describe('cart ownership (#55)', () => {
  test('scopes guest carts by the request session id', async () => {
    Cart.findOne.mockResolvedValue(makeCart());

    await request(app).get('/api/v1/cart').set('x-session-id', 'guest-a');
    await request(app).get('/api/v1/cart').set('x-session-id', 'guest-b');

    expect(Cart.findOne).toHaveBeenNthCalledWith(1, { user: null, sessionId: 'guest-a' });
    expect(Cart.findOne).toHaveBeenNthCalledWith(2, { user: null, sessionId: 'guest-b' });
  });

  test('recovers from a duplicate-key create race by re-reading the winner', async () => {
    const winner = makeCart({ _id: 'cart-winner' });
    Cart.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(winner);
    Cart.create.mockRejectedValue(Object.assign(new Error('E11000'), { code: 11000 }));

    const response = await request(app).get('/api/v1/cart').set('x-session-id', 'guest-race');

    expect(response.status).toBe(200);
    expect(response.body.data._id).toBe('cart-winner');
    expect(Cart.create).toHaveBeenCalledTimes(1);
    expect(Cart.findOne).toHaveBeenCalledTimes(2);
  });
});

describe('product resolution (#56)', () => {
  test('rejects inactive or missing products on add-to-cart', async () => {
    Product.findOne.mockResolvedValue(null);

    const response = await request(app)
      .post('/api/v1/cart')
      .set('x-session-id', 'guest-a')
      .send({ productId: 'archived-product', quantity: 1 });

    expect(response.status).toBe(404);
    expect(Product.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ active: { $ne: false } })
    );
    expect(Cart.create).not.toHaveBeenCalled();
  });
});

describe('wishlist response contract (#53)', () => {
  test('returns the wishlist document with populated items', async () => {
    const wishlist = {
      _id: 'wishlist-1',
      items: [{ productId: 'prod-1', product }],
      populate: jest.fn().mockResolvedValue(undefined),
    };
    Wishlist.findOne.mockResolvedValue(wishlist);

    const response = await request(app).get('/api/v1/wishlist').set('x-session-id', 'guest-a');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'success',
      data: { _id: 'wishlist-1', items: [expect.objectContaining({ productId: 'prod-1' })] },
    });
  });
});

describe('review deduplication (#54)', () => {
  test('maps a duplicate-key insert to the duplicate-review 400', async () => {
    Product.findOne.mockResolvedValue(product);
    Review.findOne.mockResolvedValue(null);
    Review.create.mockRejectedValue(Object.assign(new Error('E11000'), { code: 11000 }));

    const response = await request(app)
      .post('/api/v1/reviews')
      .set('x-session-id', 'guest-a')
      .set('Authorization', `Bearer ${tokenFor(customer._id, SECRET)}`)
      .send({ productId: 'prod-1', rating: 5, title: 'Nice', text: 'Great' });

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/already reviewed/i);
  });

  test('creates a pending review for an active product', async () => {
    Product.findOne.mockResolvedValue(product);
    Review.findOne.mockResolvedValue(null);
    Review.create.mockResolvedValue({ _id: 'review-1', status: 'pending' });

    const response = await request(app)
      .post('/api/v1/reviews')
      .set('x-session-id', 'guest-b')
      .set('Authorization', `Bearer ${tokenFor(customer._id, SECRET)}`)
      .send({ productId: 'prod-1', rating: 4 });

    expect(response.status).toBe(201);
    expect(Review.create).toHaveBeenCalledWith(
      expect.objectContaining({ rating: 4, isVerifiedPurchase: false, name: customer.name })
    );
  });
});
