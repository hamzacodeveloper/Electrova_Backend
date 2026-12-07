// Cart controller for Electrova eCommerce backend
// Maps to frontend cart state in electrova/src/redux/features/cart/cartSlice.js

const Cart = require('../models/Cart');
const asyncHandler = require('express-async-handler');
const Product = require('../models/Product');

// Resolve a product by Mongo _id, frontend stable `id`, or slug
async function resolveProduct(ref) {
  if (!ref) return null;
  const mongoose = require('mongoose');
  if (mongoose.Types.ObjectId.isValid(ref) && String(ref).length === 24) {
    const byObjectId = await Product.findById(ref);
    if (byObjectId) return byObjectId;
  }
  return Product.findOne({ $or: [{ id: String(ref) }, { slug: String(ref) }] });
}

function findCartQuery(req) {
  if (req.user) return { user: req.user._id };
  return { user: null, sessionId: req.sessionId || 'guest' };
}

// @desc    Get cart for user (or guest session)
// @route   GET /api/v1/cart
// @access  Public (optional auth)
const getCart = asyncHandler(async (req, res) => {
  let cart = await Cart.findOne(findCartQuery(req)).populate('items.product');

  if (!cart) {
    cart = await Cart.create({
      user: req.user ? req.user._id : null,
      sessionId: req.user ? undefined : req.sessionId || 'guest',
      currency: 'USD',
    });
  }

  res.status(200).json({ status: 'success', data: cart });
});

// @desc    Add item to cart
// @route   POST /api/v1/cart
// @access  Public (optional auth)
const addItem = asyncHandler(async (req, res) => {
  const { productId, quantity, variant, currency } = req.body;

  if (!productId) {
    return res.status(400).json({ status: 'error', message: 'Product ID is required' });
  }

  const product = await resolveProduct(productId);
  if (!product) {
    return res.status(404).json({ status: 'error', message: 'Product not found' });
  }

  const cartCurrency = currency || 'USD';
  let cart = await Cart.findOne(findCartQuery(req));
  if (!cart) {
    cart = new Cart({
      user: req.user ? req.user._id : null,
      sessionId: req.user ? undefined : req.sessionId || 'guest',
      currency: cartCurrency,
    });
  }

  const qty = Math.max(1, Number(quantity) || 1);
  await cart.addItem(
    product._id,
    qty,
    product.price,
    cartCurrency,
    product.title,
    product.image,
    product.id,
    variant || null
  );

  await cart.populate('items.product');
  res.status(200).json({ status: 'success', data: cart });
});

// @desc    Remove item from cart
// @route   DELETE /api/v1/cart/items/:productId
// @access  Public (optional auth)
const removeItem = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne(findCartQuery(req));
  if (!cart) {
    return res.status(404).json({ status: 'error', message: 'Cart not found' });
  }
  await cart.removeItem(req.params.productId);
  await cart.populate('items.product');
  res.status(200).json({ status: 'success', data: cart });
});

// @desc    Update item quantity in cart
// @route   PATCH /api/v1/cart/items/:productId
// @access  Public (optional auth)
const updateQuantity = asyncHandler(async (req, res) => {
  const { quantity } = req.body;
  const cart = await Cart.findOne(findCartQuery(req));
  if (!cart) {
    return res.status(404).json({ status: 'error', message: 'Cart not found' });
  }
  await cart.updateQuantity(req.params.productId, Number(quantity) || 1);
  await cart.populate('items.product');
  res.status(200).json({ status: 'success', data: cart });
});

// @desc    Clear cart
// @route   DELETE /api/v1/cart  (and POST /api/v1/cart/clear alias)
// @access  Public (optional auth)
const clearCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne(findCartQuery(req));
  if (!cart) {
    return res.status(200).json({
      status: 'success',
      data: { items: [], totalPrice: 0, totalItems: 0, currency: 'USD' },
    });
  }
  await cart.clear();
  res.status(200).json({ status: 'success', data: cart });
});

// @desc    Merge guest cart into user cart (called after login)
// @route   POST /api/v1/cart/merge
// @access  Private
const mergeCart = asyncHandler(async (req, res) => {
  const guestSessionId = req.body.guestSessionId || req.sessionId;
  if (!guestSessionId) {
    return res.status(400).json({ status: 'error', message: 'guestSessionId is required' });
  }

  const guestCart = await Cart.findOne({ user: null, sessionId: guestSessionId });
  let userCart = await Cart.findOne({ user: req.user._id });

  if (!userCart) {
    userCart = await Cart.create({ user: req.user._id, currency: 'USD' });
  }

  if (guestCart) {
    for (const item of guestCart.items) {
      await userCart.addItem(
        item.product,
        item.quantity,
        item.priceAtAddition,
        item.currency,
        item.title,
        item.image,
        item.productId,
        item.variant
      );
    }
    await Cart.findOneAndDelete({ _id: guestCart._id });
  }

  await userCart.populate('items.product');
  res.status(200).json({ status: 'success', data: userCart });
});

module.exports = {
  getCart,
  addItem,
  removeItem,
  updateQuantity,
  clearCart,
  mergeCart,
};
