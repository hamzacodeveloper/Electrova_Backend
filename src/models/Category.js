// Mongoose schema for Category model
// Maps to frontend category data shapes in electrova/src/data/categoriesData.js
// and category service contracts in categoryService.js

const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    // Unique slug for API routes (e.g., /categories/[slug])
    slug: {
      type: String,
      required: true,
      lowercase: true,
    },
    // Category name from frontend data
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
    },
    // Description of the category
    description: {
      type: String,
      trim: true,
    },
    // Image path from frontend data
    image: {
      type: String,
      default: 'category-default.jpg',
    },
    // Parent category (for hierarchical categories if needed)
    parent: {
      type: String,
      default: null,
    },
    // Order/index for sorting
    order: {
      type: Number,
      default: 0,
    },
    // Active status
    active: {
      type: Boolean,
      default: true,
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
categorySchema.index({ name: 1 }, { unique: true });
categorySchema.index({ slug: 1 }, { unique: true });
categorySchema.index({ active: 1 });

const Category = mongoose.model('Category', categorySchema);

module.exports = Category;