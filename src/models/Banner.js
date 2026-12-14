// Mongoose schema for Banner model
// Maps to frontend hero banner data in electrova/src/data/heroBannerData.js

const mongoose = require('mongoose');

const bannerSchema = new mongoose.Schema(
  {
    // Slide order/index
    order: {
      type: Number,
      required: true,
      default: 0,
    },
    // Slide title from frontend data
    title: {
      type: String,
      required: [true, 'Banner title is required'],
      trim: true,
    },
    // Subtitle or CTA text
    subtitle: {
      type: String,
      trim: true,
    },
    // CTA button text
    ctaText: {
      type: String,
      default: 'Shop Now',
    },
    // CTA link URL
    ctaLink: {
      type: String,
      default: '/',
    },
    // Image path from frontend data
    image: {
      type: String,
      required: [true, 'Banner image is required'],
    },
    // Link target (_blank, _self)
    ctaTarget: {
      type: String,
      enum: ['_self', '_blank'],
      default: '_self',
    },
    // Active dates/status
    isActive: {
      type: Boolean,
      default: true,
    },
    // Start and end dates for promotional banners
    startDate: Date,
    endDate: Date,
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
bannerSchema.index({ order: 1 });
bannerSchema.index({ isActive: 1 });
bannerSchema.index({ order: 1, isActive: 1 });

const Banner = mongoose.model('Banner', bannerSchema);

module.exports = Banner;