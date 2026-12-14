// Confirms the owner-uniqueness indexes that protect cart/wishlist creation and
// the one-review-per-user-per-product rule. Schema-level only: no database needed.

const Cart = require('./Cart');
const Wishlist = require('./Wishlist');
const Review = require('./Review');

function findIndex(Model, predicate) {
  return Model.schema.indexes().find(([fields]) => predicate(fields));
}

describe('owner and review uniqueness indexes', () => {
  test.each([
    ['Cart', Cart],
    ['Wishlist', Wishlist],
  ])('%s has unique partial indexes for user and guest session owners', (_, Model) => {
    const userIndex = findIndex(Model, (fields) => fields.user === 1 && !fields.sessionId);
    expect(userIndex).toBeDefined();
    expect(userIndex[1].unique).toBe(true);
    expect(userIndex[1].partialFilterExpression).toEqual({ user: { $type: 'objectId' } });

    const sessionIndex = findIndex(Model, (fields) => fields.sessionId === 1 && !fields.user);
    expect(sessionIndex).toBeDefined();
    expect(sessionIndex[1].unique).toBe(true);
    expect(sessionIndex[1].partialFilterExpression).toEqual({
      user: null,
      sessionId: { $type: 'string' },
    });
  });

  test('Review enforces one review per signed-in user and product', () => {
    const reviewIndex = findIndex(
      Review,
      (fields) => fields.user === 1 && fields.product === 1
    );
    expect(reviewIndex).toBeDefined();
    expect(reviewIndex[1].unique).toBe(true);
    expect(reviewIndex[1].partialFilterExpression).toEqual({ user: { $type: 'objectId' } });
  });
});
