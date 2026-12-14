// Wishlist controller for Electrova eCommerce backend
const asyncHandler = require('express-async-handler');
const Wishlist = require('../models/Wishlist');
const { resolveActiveProduct } = require('../utils/productResolver');

function ownerQuery(req) {
  if (req.user) return { user: req.user._id };
  return { user: null, sessionId: req.sessionId || 'guest' };
}

function newWishlistFields(req) {
  return {
    user: req.user ? req.user._id : null,
    sessionId: req.user ? undefined : req.sessionId || 'guest',
    items: [],
  };
}

// Find or create the caller's wishlist, tolerating the unique-owner-index race
// when two first requests arrive concurrently.
async function findOrCreateWishlist(req) {
  const query = ownerQuery(req);
  let wishlist = await Wishlist.findOne(query);
  if (wishlist) return wishlist;

  try {
    return await Wishlist.create(newWishlistFields(req));
  } catch (error) {
    if (error.code === 11000) {
      const existing = await Wishlist.findOne(query);
      if (existing) return existing;
    }
    throw error;
  }
}

// @desc    Get wishlist
// @route   GET /api/v1/wishlist
const getWishlist = asyncHandler(async (req, res) => {
  const wishlist = await findOrCreateWishlist(req);
  await wishlist.populate('items.product');
  res.status(200).json({ status: 'success', data: wishlist });
});

// @desc    Add item to wishlist
// @route   POST /api/v1/wishlist
const addItem = asyncHandler(async (req, res) => {
  const { productId } = req.body;
  const product = await resolveActiveProduct(productId);
  if (!product) {
    return res.status(404).json({ status: 'error', message: 'Product not found' });
  }

  const wishlist = await findOrCreateWishlist(req);

  const exists = wishlist.items.some((item) => item.productId === product.id);
  if (!exists) {
    wishlist.items.push({
      product: product._id,
      productId: product.id,
      title: product.title,
      image: product.image,
    });
    await wishlist.save();
  }

  await wishlist.populate('items.product');
  res.status(200).json({ status: 'success', data: wishlist });
});

// @desc    Remove item from wishlist
// @route   DELETE /api/v1/wishlist/:productId
const removeItem = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const wishlist = await Wishlist.findOne(ownerQuery(req));
  if (!wishlist) {
    return res.status(404).json({ status: 'error', message: 'Wishlist not found' });
  }
  wishlist.items = wishlist.items.filter(
    (item) => item.productId !== productId && String(item.product) !== productId
  );
  await wishlist.save();
  await wishlist.populate('items.product');
  res.status(200).json({ status: 'success', data: wishlist });
});

// @desc    Clear wishlist
// @route   DELETE /api/v1/wishlist
const clearWishlist = asyncHandler(async (req, res) => {
  let wishlist = await Wishlist.findOne(ownerQuery(req));
  if (wishlist) {
    wishlist.items = [];
    await wishlist.save();
  }
  res.status(200).json({ status: 'success', data: wishlist || { items: [] } });
});

module.exports = { getWishlist, addItem, removeItem, clearWishlist };
