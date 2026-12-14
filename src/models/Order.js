// Mongoose schema for Order model
// Maps to frontend order data in electrova/src/data/ordersData.js
// and backend order API requirements from Backend.md
// CRITICAL: Immutable currency/rate snapshots for historical orders

const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    // Order ID (stable, can match frontend IDs where applicable)
    orderId: {
      type: String,
      required: true,
    },
    // User association (nullable for guest orders)
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    // Order status (pending, confirmed, processing, shipped, delivered, cancelled)
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'],
      default: 'pending',
    },
    // Payment method (from frontend checkout)
    paymentMethod: {
      type: String,
      enum: ['credit_card', 'debit_card', 'paypal', 'stripe', 'cod', 'bank_transfer'],
    },
    // Payment status
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
    },
    // Currency snapshot at time of order (immutable - 280 PKR/USD or whatever rate was active)
    currency: {
      type: String,
      enum: ['PKR', 'USD'],
      required: [true, 'Order currency is required'],
    },
    // Applied exchange rate at time of order (immutable snapshot)
    exchangeRate: {
      type: Number,
      required: [true, 'Exchange rate is required'],
      min: [0, 'Exchange rate must be positive'],
    },
    // Discount applied (coupon) in the order currency
    discount: {
      type: Number,
      default: 0,
      min: [0, 'Discount must be non-negative'],
    },
    // Grand total in the order's currency (server-authoritative, never trust client)
    grandTotal: {
      type: Number,
      required: [true, 'Order grand total is required'],
      min: [0, 'Grand total must be positive'],
    },
    // Breakdown totals
    subtotal: {
      type: Number,
      required: [true, 'Order subtotal is required'],
      min: [0, 'Subtotal must be positive'],
    },
    shipping: {
      type: Number,
      default: 0,
      min: [0, 'Shipping must be non-negative'],
    },
    tax: {
      type: Number,
      default: 0,
      min: [0, 'Tax must be non-negative'],
    },
    // Snapshot of items at time of order (immutable)
    items: [
      {
        // Product reference
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Product',
        },
        // Product ID from frontend data (stable)
        productId: {
          type: String,
          required: true,
        },
        // Product title at time of order (snapshot)
        title: {
          type: String,
          required: true,
        },
        // Product image at time of order (snapshot)
        image: {
          type: String,
        },
        // Quantity ordered
        quantity: {
          type: Number,
          required: true,
          min: [1, 'Quantity must be at least 1'],
        },
        // Price per item at time of order (snapshotted - never changes)
        pricePerItem: {
          type: Number,
          required: true,
          min: [0, 'Price per item must be positive'],
        },
        // Currency of each item (matches order currency)
        currency: {
          type: String,
          enum: ['PKR', 'USD'],
          default: 'PKR',
        },
      },
    ],
    // Shipping address snapshot (immitable)
    shippingAddress: {
      type: {
        type: String, // e.g., "home", "work", "billing"
      },
      addressLine1: {
        type: String,
        required: true,
      },
      addressLine2: {
        type: String,
      },
      city: {
        type: String,
        required: true,
      },
      state: {
        type: String,
      },
      postalCode: {
        type: String,
        required: true,
      },
      country: {
        type: String,
        required: true,
      },
    },
    // Billing address (may differ from shipping)
    billingAddress: {
      type: {
        type: String,
      },
      addressLine1: {
        type: String,
      },
      addressLine2: {
        type: String,
      },
      city: {
        type: String,
      },
      state: {
        type: String,
      },
      postalCode: {
        type: String,
      },
      country: {
        type: String,
      },
    },
    // Order timestamps
    orderedAt: {
      type: Date,
      default: Date.now,
    },
    // Delivery estimate
    estimatedDelivery: Date,
    // Carrier tracking information (set by admin)
    tracking: {
      carrier: { type: String, trim: true },
      trackingNumber: { type: String, trim: true },
      trackingUrl: { type: String, trim: true },
    },
    // Internal admin notes (never shown to customers)
    adminNotes: {
      type: String,
      trim: true,
    },
    // Inventory lifecycle flags (idempotent deduction/restoration)
    inventoryDeducted: {
      type: Boolean,
      default: false,
    },
    inventoryRestored: {
      type: Boolean,
      default: false,
    },
    // Notes
    notes: {
      type: String,
    },
    // IP address (for fraud prevention)
    ipAddress: {
      type: String,
    },
    // User agent (for fraud prevention)
    userAgent: {
      type: String,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for common query patterns
orderSchema.index({ user: 1, status: 1 });
orderSchema.index({ orderId: 1 }, { unique: true });
orderSchema.index({ currency: 1 });
orderSchema.index({ status: 1 });
orderSchema.index({ orderedAt: -1 });
orderSchema.index({ paymentStatus: 1 });

// Virtual for display total (computed from snapshots - read-only)
orderSchema.virtual('displayTotal').get(function () {
  // Returns total in the order's currency format
  return this.grandTotal;
});

// Method to calculate order total from items (should match grandTotal)
orderSchema.methods.calculateTotal = function () {
  const subtotal = this.items.reduce(
    (sum, item) => sum + item.pricePerItem * item.quantity,
    0
  );

  const shipping = this.shippingAddress ? /* computed */ 0 : 0; // Would need shipping rules
  const tax = /* computed based on subtotal and location */ 0;

  this.subtotal = subtotal;
  this.shipping = shipping;
  this.tax = tax;

  this.grandTotal = subtotal + shipping + tax;

  return this.grandTotal;
};

// Method to get total in opposite currency (conversion using saved rate)
orderSchema.methods.getTotalInCurrency = function (targetCurrency) {
  if (targetCurrency === this.currency) {
    return this.grandTotal;
  }

  // Convert using the SAVED order rate (immutable snapshot)
  const rate = this.exchangeRate; // e.g., 280 PKR per 1 USD

  if (this.currency === 'USD' && targetCurrency === 'PKR') {
    return this.grandTotal * rate; // USD -> PKR using saved rate
  }

  if (this.currency === 'PKR' && targetCurrency === 'USD') {
    return this.grandTotal / rate; // PKR -> USD using saved rate
  }

  return this.grandTotal;
};

const Order = mongoose.model('Order', orderSchema);

module.exports = Order;