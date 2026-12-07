// Wishlist controller for Electrova eCommerce backend
const asyncHandler = require('express-async-handler');
const mongoose = require('mongoose');
const Wishlist = require('../models/Wishlist');
const Product = require('../models/Product');

async function resolveProduct(ref) {
  if (!ref) return null;
  if (mongoose.Types.ObjectId.isValid(ref) && String(ref).length === 24) {
    const byObjectId = await Product.findById(ref);
    if (byObjectId) return byObjectId;
  }
  return Product.findOne({ $or: [{ id: String(ref) }, { slug: String(ref) }] });
}

function ownerQuery(req) {
  if (req.user) return { user: req.user._id };
  return { user: null, sessionId: req.sessionId || 'guest' };
}

// @desc    Get wishlist
// @route   GET /api/v1/wishlist
const getWishlist = asyncHandler(async (req, res) => {
  let wishlist = await Wishlist.findOne(ownerQuery(req)).populate('items.product');
  if (!wishlist) {
    wishlist = await Wishlist.create({
      user: req.user ? req.user._id : null,
      sessionId: req.user ? undefined : req.sessionId || 'guest',
      items: [],
    });
  }
  res.status(200).json({ status: 'success', data: wishlist });
});

// @desc    Add item to wishlist
// @route   POST /api/v1/wishlist
const addItem = asyncHandler(async (req, res) => {
  const { productId } = req.body;
  const product = await resolveProduct(productId);
  if (!product) {
    return res.status(404).json({ status: 'error', message: 'Product not found' });
  }

  let wishlist = await Wishlist.findOne(ownerQuery(req));
  if (!wishlist) {
    wishlist = new Wishlist({
      user: req.user ? req.user._id : null,
      sessionId: req.user ? undefined : req.sessionId || 'guest',
      items: [],
    });
  }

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
