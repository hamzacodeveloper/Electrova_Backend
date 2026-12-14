// Mongoose schema for Review model
// Maps to review functionality requirements from Backend.md
// Authorized creation only under purchase/moderation rules

const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    // Product reference
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    // Product ID from frontend data (stable)
    productId: {
      type: String,
      required: true,
    },
    // User reference (nullable for guest reviews, but typically authenticated)
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    // User name (for guest reviews)
    name: {
      type: String,
      trim: true,
    },
    // User email (for guest reviews, not stored in User model)
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    // Rating from 1 to 5
    rating: {
      type: Number,
      min: [1, 'Rating must be at least 1'],
      max: [5, 'Rating must be at most 5'],
      required: true,
    },
    // Review text
    title: {
      type: String,
      trim: true,
    },
    text: {
      type: String,
      trim: true,
    },
    // Moderation status
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    // Whether the review is verified purchase
    isVerifiedPurchase: {
      type: Boolean,
      default: false,
    },
    // Helpful votes count
    helpfulVotes: {
      type: Number,
      default: 0,
      min: [0, 'Helpful votes must be non-negative'],
    },
    // Timestamps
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

// Indexes
reviewSchema.index({ product: 1, status: 1 });
reviewSchema.index({ product: 1, createdAt: -1 });
reviewSchema.index({ status: 1 });
// One review per signed-in user per product. Reviews without a user (guest or
// seeded content) are exempt so the unique index only covers real accounts.
reviewSchema.index(
  { user: 1, product: 1 },
  { unique: true, partialFilterExpression: { user: { $type: 'objectId' } } }
);

// Method to check if review is approved
reviewSchema.methods.isApproved = function () {
  return this.status === 'approved';
};

// Virtual for display name
reviewSchema.virtual('displayName').get(function () {
  return this.name || 'Anonymous';
});

const Review = mongoose.model('Review', reviewSchema);

module.exports = Review;