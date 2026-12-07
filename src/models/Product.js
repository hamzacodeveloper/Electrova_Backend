// Mongoose schema for Product model
// Maps to frontend product data shapes in electrova/src/data/productsData.js
// and frontend service contracts in productService.js

const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    // Stable ID from frontend data (preserved where possible)
    id: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    // Unique slug for API routes (e.g., /products/[slug])
    slug: {
      type: String,
      required: true,
      lowercase: true,
    },
    // Title/name from frontend data
    title: {
      type: String,
      required: [true, 'Product title is required'],
      trim: true,
    },
    // Description from frontend data
    description: {
      type: String,
      trim: true,
    },
    // Price as numeric (cents or dollars depending on currency)
    price: {
      type: Number,
      required: [true, 'Product price is required'],
      min: [0, 'Price must be positive'],
    },
    // Original price for comparison (formattedOriginalPrice in frontend)
    originalPrice: {
      type: Number,
      min: [0, 'Original price must be positive'],
    },
    // Discount percentage (if applicable, from highlight or computed)
    discountPercentage: {
      type: Number,
      min: [0, 'Discount must be between 0-100'],
      max: [100, 'Discount must be between 0-100'],
    },
    // Rating from frontend data (1-5)
    rating: {
      type: Number,
      min: [1, 'Rating must be at least 1'],
      max: [5, 'Rating must be at most 5'],
    },
    // Review count from frontend data
    reviewCount: {
      type: Number,
      default: 0,
      min: [0, 'Review count must be non-negative'],
    },
    // isNew flag from frontend data
    isNew: {
      type: Boolean,
      default: false,
    },
    // isBestSeller flag from frontend data
    isBestSeller: {
      type: Boolean,
      default: false,
    },
    // Active status
    active: {
      type: Boolean,
      default: true,
    },
    // Brand reference (from frontend data - brand field)
    brand: {
      type: String,
      trim: true,
    },
    // Category reference (from frontend data - category field)
    category: {
      type: String,
      trim: true,
    },
    // Sub-category (from frontend data - subCategory field)
    subCategory: {
      type: String,
      trim: true,
    },
    // Highlights from frontend data (array of key features)
    highlights: {
      type: [String],
      default: [],
    },
    // Image paths from frontend data (image is main, can have multiple)
    image: {
      type: String,
      default: 'product-default.jpg',
    },
    // Additional images (could be stored as array or separate model)
    images: {
      type: [String],
      default: [],
    },
    // Stock/inventory
    stock: {
      type: Number,
      default: 0,
      min: [0, 'Stock must be non-negative'],
    },
    // SKU (stock keeping unit)
    sku: {
      type: String,
      trim: true,
    },
    // Weight or other specifications
    specifications: {
      type: Map,
      of: String,
      default: {},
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
    suppressReservedKeysWarning: true,
  }
);

// Indexes for common query patterns
productSchema.index({ slug: 1 }, { unique: true });
productSchema.index({ title: 'text' }); // Text search index
productSchema.index({ price: 1 });
productSchema.index({ rating: 1 });
productSchema.index({ isNew: 1 });
productSchema.index({ isBestSeller: 1 });
productSchema.index({ active: 1 });
productSchema.index({ category: 1 });
productSchema.index({ brand: 1 });
productSchema.index({ subCategory: 1 });

// Text search method
productSchema.methods.searchProducts = function (query) {
  return this.model('Product').find({ $text: { $search: query } });
};

const Product = mongoose.model('Product', productSchema);

module.exports = Product;