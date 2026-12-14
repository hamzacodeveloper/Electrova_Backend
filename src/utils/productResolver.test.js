// Unit tests for the active-product resolver used by cart/wishlist/reviews.
// The Product model is mocked so no database is required.

jest.mock('../models/Product', () => ({
  findOne: jest.fn(),
}));

const Product = require('../models/Product');
const { resolveActiveProduct } = require('./productResolver');

describe('resolveActiveProduct', () => {
  beforeEach(() => {
    Product.findOne.mockReset();
  });

  test('filters by active for the stable-id/slug lookup', async () => {
    const product = { _id: 'p1', id: 'prod-1' };
    Product.findOne.mockResolvedValueOnce(product);

    await expect(resolveActiveProduct('prod-1')).resolves.toBe(product);
    expect(Product.findOne).toHaveBeenCalledWith({
      $or: [{ id: 'prod-1' }, { slug: 'prod-1' }],
      active: { $ne: false },
    });
  });

  test('retries by stable id/slug with the active filter when an ObjectId misses', async () => {
    const product = { _id: 'p1' };
    Product.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(product);

    await expect(resolveActiveProduct('507f1f77bcf86cd799439011')).resolves.toBe(product);
    expect(Product.findOne).toHaveBeenNthCalledWith(1, {
      _id: '507f1f77bcf86cd799439011',
      active: { $ne: false },
    });
    expect(Product.findOne).toHaveBeenNthCalledWith(2, {
      $or: [{ id: '507f1f77bcf86cd799439011' }, { slug: '507f1f77bcf86cd799439011' }],
      active: { $ne: false },
    });
  });

  test('returns null when the product is missing or inactive', async () => {
    Product.findOne.mockResolvedValue(null);
    await expect(resolveActiveProduct('missing')).resolves.toBeNull();
    await expect(resolveActiveProduct(undefined)).resolves.toBeNull();
  });
});
