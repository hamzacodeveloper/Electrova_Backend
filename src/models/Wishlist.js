// Mongoose schema for Wishlist model
// Maps to frontend wishlist state in electrova/src/redux/features/wishlist/wishlistSlice.js
// and localStorage persistence in ReduxProvider

const mongoose = require('mongoose');

const wishlistSchema = new mongoose.Schema(
  {
    // User association (nullable for guest wishlists)
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    // Session ID for guest wishlists (when user is not logged in)
    sessionId: {
      type: String,
    },
    // Wishlist items array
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
        // Product title
        title: {
          type: String,
        },
        // Product image
        image: {
          type: String,
        },
        // Date added
        addedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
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

// Indexes for fast lookups - one wishlist per user and one per guest session.
// Partial indexes keep the guest (user: null) and user spaces independent while
// still enforcing uniqueness inside each one.
wishlistSchema.index(
  { user: 1 },
  { unique: true, partialFilterExpression: { user: { $type: 'objectId' } } }
);
wishlistSchema.index(
  { sessionId: 1 },
  {
    unique: true,
    partialFilterExpression: { user: null, sessionId: { $type: 'string' } },
  }
);
wishlistSchema.index({ 'items.product': 1 });

// Method to add item to wishlist
wishlistSchema.methods.addItem = async function (productId) {
  // Check if item already exists
  const exists = this.items.some(
    (item) => item.productId === productId.toString()
  );

  if (!exists) {
    this.items.push({
      productId,
    });
  }

  await this.save();
  return this;
};

// Method to remove item from wishlist
wishlistSchema.methods.removeItem = async function (productId) {
  this.items = this.items.filter(
    (item) => item.productId !== productId.toString()
  );

  await this.save();
  return this;
};

// Method to clear wishlist
wishlistSchema.methods.clear = async function () {
  this.items = [];
  await this.save();
  return this;
};

const Wishlist = mongoose.model('Wishlist', wishlistSchema);

module.exports = Wishlist;