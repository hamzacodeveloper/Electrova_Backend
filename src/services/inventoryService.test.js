// Unit tests for inventory validation paths that do not require a database.

const { deductItems } = require('./inventoryService');

describe('inventoryService input validation', () => {
  test('rejects an item with no product before touching the database', async () => {
    await expect(deductItems([{ product: null, quantity: 1 }], { orderId: 'TEST' })).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  test('rejects a non-positive or fractional quantity', async () => {
    await expect(deductItems([{ product: { _id: 'x' }, quantity: 0 }], { orderId: 'TEST' })).rejects.toMatchObject({
      statusCode: 400,
    });
    await expect(deductItems([{ product: { _id: 'x' }, quantity: 1.5 }], { orderId: 'TEST' })).rejects.toMatchObject({
      statusCode: 400,
    });
  });
});
