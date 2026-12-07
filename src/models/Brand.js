// Mongoose schema for Brand model
// Maps to frontend brand data where present in product data

const mongoose = require('mongoose');

const brandSchema = new mongoose.Schema(
  {
    // Unique slug for API routes
    slug: {
      type: String,
      required: true,
      lowercase: true,
    },
    // Brand name from frontend data
    name: {
      type: String,
      required: [true, 'Brand name is required'],
      trim: true,
    },
    // Brand logo image path
    logo: {
      type: String,
      default: 'brand-default.svg',
    },
    // Brand description or heritage
    description: {
      type: String,
      trim: true,
    },
    // Active status
    active: {
      type: Boolean,
      default: true,
    },
    // Products count (computed during seeding)
    productCount: {
      type: Number,
      default: 0,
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
brandSchema.index({ slug: 1 }, { unique: true });
brandSchema.index({ name: 1 }, { unique: true });
brandSchema.index({ active: 1 });

const Brand = mongoose.model('Brand', brandSchema);

module.exports = Brand;