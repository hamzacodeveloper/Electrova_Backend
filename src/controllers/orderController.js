// Checkout controller for Electrova eCommerce backend
// Handles order creation with currency/rate snapshots and coupon validation

const asyncHandler = require('express-async-handler');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Cart = require('../models/Cart');
const currencyService = require('../services/currencyService');

// @desc    Create order from cart
// @route   POST /api/v1/orders
// @access  Private
const createOrder = asyncHandler(async (req, res) => {
  const {
    shippingAddress,
    paymentMethod,
    couponCode,
    currency: requestedCurrency
  } = req.body;

  // Get user's cart
  let cart;

  if (req.user && req.user.id) {
    cart = await Cart.findOne({ user: req.user.id }).populate('items.product');
  } else {
    cart = await Cart.findOne({ sessionId: req.sessionId || 'guest' }).populate('items.product');
  }

  if (!cart || cart.items.length === 0) {
    return res.status(400).json({
      status: 'error',
      message: 'Cart is empty',
    });
  }

  // Determine currency - use requested or default to cart currency
  const currency = requestedCurrency || cart.currency || 'USD';

  if (!currencyService.isSupportedCurrency(currency)) {
    return res.status(400).json({
      status: 'error',
      message: `Unsupported currency: ${currency}`,
    });
  }

  // Canonical product prices are stored in USD. Compute authoritative subtotal in USD.
  let subtotalUsd = 0;
  cart.items.forEach((item) => {
    subtotalUsd += item.priceAtAddition * item.quantity;
  });

  // Convert to the order currency if needed (server-authoritative)
  const exchangeRate = currencyService.getExchangeRate(); // PKR per 1 USD
  const subtotal =
    currency === 'PKR'
      ? currencyService.convertCurrency(subtotalUsd, 'USD', 'PKR').amount
      : Math.round(subtotalUsd * 100) / 100;

  // Validate coupon if provided
  let discount = 0;
  let discountMessage = '';

  if (couponCode) {
    const couponValidation = currencyService.validateCoupon(couponCode, {
      totalPrice: subtotal,
      shipping: 0,
    });

    if (!couponValidation.valid) {
      return res.status(400).json({
        status: 'error',
        message: couponValidation.message,
      });
    }

    discount = couponValidation.discount;
    discountMessage = couponValidation.message;
  }

  // Calculate shipping
  const shippingCalc = currencyService.calculateShipping(subtotal, currency);

  // Calculate tax
  const taxCalc = currencyService.calculateTax(subtotal, currency);

  // Calculate total
  const total =
    Math.round((subtotal - discount + shippingCalc.shippingCost + taxCalc.taxAmount) * 100) /
    100;

  // Generate a stable, unique order id
  const orderId = `ELV-${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;

  // Create order with immutable currency/rate snapshots
  const order = await Order.create({
    orderId,
    user: req.user ? req.user._id : null,
    currency,
    exchangeRate, // Snapshot of rate at order time (e.g., 280)
    subtotal,
    shipping: shippingCalc.shippingCost,
    tax: taxCalc.taxAmount,
    discount,
    grandTotal: total,
    paymentMethod,
    paymentStatus: paymentMethod === 'cod' ? 'pending' : 'pending',
    shippingAddress,
    items: cart.items.map((item) => ({
      product: item.product._id,
      productId: item.productId,
      title: item.title,
      image: item.image,
      quantity: item.quantity,
      pricePerItem:
        currency === 'PKR'
          ? currencyService.convertCurrency(item.priceAtAddition, 'USD', 'PKR').amount
          : item.priceAtAddition,
      currency,
    })),
  });

  // Clear cart after order creation
  if (req.user) {
    await Cart.findOneAndDelete({ user: req.user._id });
  } else {
    await Cart.findOneAndDelete({ user: null, sessionId: req.sessionId || 'guest' });
  }

  res.status(201).json({
    status: 'success',
    data: {
      orderId: order.orderId,
      order: {
        id: order._id,
        orderId: order.orderId,
        status: order.status,
        currency: order.currency,
        exchangeRate: order.exchangeRate,
        subtotal: order.subtotal,
        shipping: order.shipping,
        tax: order.tax,
        discount: order.discount,
        grandTotal: order.grandTotal,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        items: order.items,
        createdAt: order.createdAt,
      },
      discountMessage,
      shippingCalc,
      taxCalc,
    },
  });
});

// @desc    Get order by ID
// @route   GET /api/v1/orders/:id
// @access  Private
const getOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ orderId: req.params.id })
    .populate('items.product')
    .populate('user', 'name email');

  if (!order) {
    return res.status(404).json({
      status: 'not found',
      message: 'Order not found',
    });
  }

  // Check authorization - user can only view their own orders
  if (req.user && order.user && req.user.id.toString() !== order.user._id.toString() && req.user.role !== 'admin') {
    return res.status(403).json({
      status: 'error',
      message: 'Not authorized to view this order',
    });
  }

  res.status(200).json({
    status: 'success',
    data: order,
  });
});

// @desc    Get user's order history
// @route   GET /api/v1/orders
// @access  Private
const getOrderHistory = asyncHandler(async (req, res) => {
  if (!req.user) {
    return res.status(200).json({
      status: 'success',
      count: 0,
      data: [],
    });
  }

  const orders = await Order.find({ user: req.user._id })
    .sort({ orderedAt: -1 })
    .populate('items.product')
    .limit(50);

  res.status(200).json({
    status: 'success',
    count: orders.length,
    data: orders,
  });
});

// @desc    Get order total in different currency (using snapshotted rate)
// @route   GET /api/v1/orders/:id/total-in-currency/:targetCurrency
// @access  Private
const getOrderTotalInCurrency = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ orderId: req.params.id });

  if (!order) {
    return res.status(404).json({
      status: 'not found',
      message: 'Order not found',
    });
  }

  const requesterId = String(req.user._id || req.user.id || '');
  if (order.user && String(order.user) !== requesterId && req.user.role !== 'admin') {
    return res.status(403).json({
      status: 'error',
      message: 'Not authorized to view this order',
    });
  }

  const targetCurrency = req.params.targetCurrency;

  if (!currencyService.isSupportedCurrency(targetCurrency)) {
    return res.status(400).json({
      status: 'error',
      message: `Unsupported target currency: ${targetCurrency}`,
    });
  }

  const totalConversion = currencyService.calculateOrderTotalInCurrency(order, targetCurrency);

  res.status(200).json({
    status: 'success',
    data: {
      orderId: order.orderId,
      originalCurrency: order.currency,
      originalExchangeRate: order.exchangeRate,
      targetCurrency,
      totalInTargetCurrency: totalConversion.amount,
      rateUsed: totalConversion.rate,
      snapshotted: totalConversion.snapshotted,
      originalGrandTotal: order.grandTotal,
    },
  });
});

const cancelOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ orderId: req.params.id });

  if (!order) {
    return res.status(404).json({
      status: 'not found',
      message: 'Order not found',
    });
  }

  const userId = String(req.user._id || req.user.id || '');
  if (!order.user || String(order.user) !== userId) {
    return res.status(403).json({
      status: 'error',
      message: 'You are not allowed to cancel this order',
    });
  }

  if (!['pending', 'confirmed', 'processing'].includes(order.status)) {
    return res.status(400).json({
      status: 'error',
      message: `Order cannot be cancelled when it is ${order.status}`,
    });
  }

  order.status = 'cancelled';
  await order.save();

  res.status(200).json({
    status: 'success',
    message: 'Order cancelled',
    data: { orderId: order.orderId, status: order.status },
  });
});

module.exports = {
  createOrder,
  getOrder,
  getOrderHistory,
  getOrderTotalInCurrency,
  cancelOrder,
};