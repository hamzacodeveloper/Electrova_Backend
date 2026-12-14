// Shared product resolver for public cart/wishlist/review flows.
// Only active products may be added to or read through these endpoints.

const mongoose = require('mongoose');
const Product = require('./../models/Product');

// `active` defaults to true for seeded/created products; treat a missing value
// as active while rejecting explicitly disabled products.
const ACTIVE_FILTER = { $ne: false };

async function resolveActiveProduct(ref) {
  if (!ref) return null;

  const value = String(ref);

  if (mongoose.Types.ObjectId.isValid(value) && value.length === 24) {
    const byObjectId = await Product.findOne({ _id: value, active: ACTIVE_FILTER });
    if (byObjectId) return byObjectId;
  }

  return Product.findOne({
    $or: [{ id: value }, { slug: value }],
    active: ACTIVE_FILTER,
  });
}

module.exports = { resolveActiveProduct };
