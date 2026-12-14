// Mongoose schema for Cart model
// Maps to frontend cart state in electrova/src/redux/features/cart/cartSlice.js
// and localStorage persistence in ReduxProvider

const mongoose = require('mongoose');

const cartSchema = new mongoose.Schema(
  {
    // User association (nullable for guest carts)
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    // Session ID for guest carts (when user is not logged in)
    sessionId: {
      type: String,
    },
    // Cart items array
    items: [
      {
        // Product reference
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Product',
          required: true,
        },
        // Product ID from frontend data (stable ID)
        productId: {
          type: String,
          required: true,
        },
        // Variant if applicable (size, color, etc.)
        variant: {
          type: String,
          default: null,
        },
        // Quantity
        quantity: {
          type: Number,
          required: true,
          min: [1, 'Quantity must be at least 1'],
          default: 1,
        },
        // Price at time of addition (snapshot for immutable order totals)
        priceAtAddition: {
          type: Number,
          required: true,
        },
        // Currency at time of addition (PKR or USD snapshot)
        currency: {
          type: String,
          enum: ['PKR', 'USD'],
          default: 'PKR',
        },
        // Product title at time of addition (snapshot)
        title: {
          type: String,
        },
        // Product image at time of addition (snapshot)
        image: {
          type: String,
        },
      },
    ],
    // Total price (calculated from items, currency-specific)
    totalPrice: {
      type: Number,
      default: 0,
    },
    // Total items count
    totalItems: {
      type: Number,
      default: 0,
    },
    // Applied coupon (if any)
    coupon: {
      type: String,
      default: null,
    },
    // Currency used for this cart
    currency: {
      type: String,
      enum: ['PKR', 'USD'],
      default: 'PKR',
    },
    // Timestamp
    createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for fast lookups - one cart per user and one per guest session.
// Partial indexes keep the guest (user: null) and user spaces independent while
// still enforcing uniqueness inside each one.
cartSchema.index(
  { user: 1 },
  { unique: true, partialFilterExpression: { user: { $type: 'objectId' } } }
);
cartSchema.index(
  { sessionId: 1 },
  {
    unique: true,
    partialFilterExpression: { user: null, sessionId: { $type: 'string' } },
  }
);
cartSchema.index({ 'items.product': 1 });

// Recalculate derived totals
cartSchema.methods.recalculate = function () {
  this.totalItems = this.items.reduce((sum, item) => sum + item.quantity, 0);
  this.totalPrice = this.items.reduce(
    (sum, item) => sum + item.priceAtAddition * item.quantity,
    0
  );
};

// Method to add item to cart
cartSchema.methods.addItem = async function (
  product,
  quantity = 1,
  priceAtAddition,
  currency = 'PKR',
  title,
  image,
  productId,
  variant = null
) {
  const stableId = (productId || product).toString();
  const itemIndex = this.items.findIndex(
    (item) => item.productId === stableId
  );

  if (itemIndex > -1) {
    this.items[itemIndex].quantity += quantity;
  } else {
    this.items.push({
      product,
      productId: stableId,
      quantity,
      priceAtAddition,
      currency,
      title,
      image,
      variant,
    });
  }

  this.recalculate();
  await this.save();
  return this;
};

// Method to remove item from cart
cartSchema.methods.removeItem = async function (productId) {
  const stableId = productId.toString();
  this.items = this.items.filter(
    (item) =>
      item.productId !== stableId &&
      String(item.product) !== stableId
  );

  this.recalculate();
  await this.save();
  return this;
};

// Method to update item quantity
cartSchema.methods.updateQuantity = async function (productId, newQuantity) {
  const stableId = productId.toString();
  const item = this.items.find(
    (item) =>
      item.productId === stableId ||
      String(item.product) === stableId
  );

  if (item) {
    item.quantity = Math.max(1, Number(newQuantity) || 1);
  }

  this.recalculate();
  await this.save();
  return this;
};

// Method to clear cart
cartSchema.methods.clear = async function () {
  this.items = [];
  this.totalPrice = 0;
  this.totalItems = 0;
  await this.save();
  return this;
};

const Cart = mongoose.model('Cart', cartSchema);

module.exports = Cart;