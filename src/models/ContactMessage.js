// Mongoose schema for ContactMessage model
// Maps to contact form submissions from electrova frontend

const mongoose = require('mongoose');

const contactMessageSchema = new mongoose.Schema(
  {
    // Form submitter name
    name: {
      type: String,
      required: [true, 'Contact name is required'],
      trim: true,
    },
    // Form submitter email (validated)
    email: {
      type: String,
      required: [true, 'Contact email is required'],
      lowercase: true,
      trim: true,
      match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})$/, 'Please fill a valid email address'],
    },
    // Subject line
    subject: {
      type: String,
      trim: true,
    },
    // Message text
    message: {
      type: String,
      required: [true, 'Message text is required'],
      trim: true,
    },
    // User agent (for reference)
    userAgent: {
      type: String,
    },
    // IP address (for reference)
    ipAddress: {
      type: String,
    },
    // Status (new, read, resolved, spam)
    status: {
      type: String,
      enum: ['new', 'read', 'resolved', 'spam'],
      default: 'new',
    },
    // Category (general, support, sales, other)
    category: {
      type: String,
      enum: ['general', 'support', 'sales', 'other'],
      default: 'general',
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
contactMessageSchema.index({ status: 1 });
contactMessageSchema.index({ createdAt: -1 });
contactMessageSchema.index({ email: 1 });

const ContactMessage = mongoose.model('ContactMessage', contactMessageSchema);

module.exports = ContactMessage;