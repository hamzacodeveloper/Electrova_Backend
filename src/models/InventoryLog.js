// Inventory ledger: append-only record of every stock movement.
const mongoose = require('mongoose');

const inventoryLogSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    productId: {
      type: String,
      trim: true,
    },
    type: {
      type: String,
      enum: ['deduct', 'restore', 'adjust'],
      required: true,
    },
    delta: {
      type: Number,
      required: true,
    },
    previousStock: {
      type: Number,
      required: true,
    },
    newStock: {
      type: Number,
      required: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
    },
    orderId: {
      type: String,
      trim: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reason: {
      type: String,
      trim: true,
    },
    note: {
      type: String,
      trim: true,
    },
    at: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

inventoryLogSchema.index({ product: 1, at: -1 });
inventoryLogSchema.index({ order: 1 });
inventoryLogSchema.index({ type: 1, at: -1 });

module.exports = mongoose.model('InventoryLog', inventoryLogSchema);
