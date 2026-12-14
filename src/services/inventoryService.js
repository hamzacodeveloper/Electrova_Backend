// Inventory service: atomic stock deduction/restoration with an append-only ledger.
// Deduction uses conditional updates (stock >= quantity) to prevent overselling.

const Product = require('../models/Product');
const InventoryLog = require('../models/InventoryLog');
const ErrorResponse = require('../utils/errorResponse');

async function writeLog(entry) {
  try {
    await InventoryLog.create(entry);
  } catch (error) {
    console.error('Unable to write inventory log:', error.message);
  }
}

/**
 * Atomically deduct stock for a list of items. Rolls back any partial
 * deduction if one item cannot be fulfilled.
 * @param {Array<{product:any, productId:string, title:string, quantity:number}>} items
 */
async function deductItems(items, { orderId, actor, reason = 'Order placed' } = {}) {
  const applied = [];
  try {
    for (const item of items) {
      const productRef = item.product;
      const productId = productRef && productRef._id ? productRef._id : productRef;
      const quantity = Number(item.quantity);

      if (!productRef || !Number.isInteger(quantity) || quantity < 1) {
        throw new ErrorResponse('Invalid item in order', 400);
      }

      const updated = await Product.findOneAndUpdate(
        { _id: productId, active: true, stock: { $gte: quantity } },
        { $inc: { stock: -quantity }, $set: { updatedAt: new Date() } },
        { new: true }
      );

      if (!updated) {
        const existing = await Product.findById(productId).select('title stock active');
        const label = item.title || (existing && existing.title) || 'item';
        const available = existing ? existing.stock : 0;
        throw new ErrorResponse(`Insufficient stock for ${label} (available: ${available})`, 409);
      }

      applied.push({
        product: updated._id,
        productId: updated.id,
        title: item.title || updated.title,
        quantity,
        previousStock: updated.stock + quantity,
        newStock: updated.stock,
      });
    }
  } catch (error) {
    if (applied.length > 0) {
      await restoreItems(applied, { orderId, actor, reason: 'Rollback failed deduction' });
    }
    throw error;
  }

  await Promise.all(
    applied.map((entry) =>
      writeLog({
        product: entry.product,
        productId: entry.productId,
        type: 'deduct',
        delta: -entry.quantity,
        previousStock: entry.previousStock,
        newStock: entry.newStock,
        orderId,
        actor,
        reason,
      })
    )
  );

  return applied;
}

/**
 * Restore stock for previously deducted items (rollback or cancellation).
 */
async function restoreItems(items, { orderId, order, actor, reason = 'Stock restored' } = {}) {
  const restored = [];
  for (const item of items) {
    const productRef = item.product;
    if (!productRef) continue;
    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) continue;

    const updated = await Product.findOneAndUpdate(
      { _id: productRef },
      { $inc: { stock: quantity }, $set: { updatedAt: new Date() } },
      { new: true }
    );
    if (!updated) continue;

    restored.push({
      product: updated._id,
      productId: updated.id,
      quantity,
      previousStock: updated.stock - quantity,
      newStock: updated.stock,
    });
  }

  await Promise.all(
    restored.map((entry) =>
      writeLog({
        product: entry.product,
        productId: entry.productId,
        type: 'restore',
        delta: entry.quantity,
        previousStock: entry.previousStock,
        newStock: entry.newStock,
        order,
        orderId,
        actor,
        reason,
      })
    )
  );

  return restored;
}

/**
 * Idempotently restore stock for a cancelled/refunded order.
 * Claims the order's restore flag atomically so it can only run once.
 */
async function restoreOrderStock(order, { actor, reason = 'Order cancelled' } = {}) {
  const Order = require('../models/Order');
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, inventoryDeducted: true, inventoryRestored: false },
    { $set: { inventoryRestored: true } },
    { new: false }
  );
  if (!claimed) return false;

  const items = order.items.map((item) => ({ product: item.product, quantity: item.quantity, title: item.title }));
  await restoreItems(items, { orderId: order.orderId, order: order._id, actor, reason });
  order.inventoryRestored = true;
  return true;
}

/**
 * Admin-driven stock adjustment by a signed delta.
 */
async function adjustStock(product, delta, { actor, reason = 'Manual adjustment', note } = {}) {
  if (!Number.isInteger(delta) || delta === 0) {
    throw new ErrorResponse('delta must be a non-zero integer', 400);
  }

  const filter = { _id: product._id };
  if (delta < 0) filter.stock = { $gte: -delta };

  const updated = await Product.findOneAndUpdate(
    filter,
    { $inc: { stock: delta }, $set: { updatedAt: new Date() } },
    { new: true }
  );

  if (!updated) {
    const current = await Product.findById(product._id).select('stock');
    throw new ErrorResponse(`Insufficient stock: current stock is ${current ? current.stock : 0}`, 400);
  }

  const previousStock = updated.stock - delta;
  await writeLog({
    product: updated._id,
    productId: updated.id,
    type: 'adjust',
    delta,
    previousStock,
    newStock: updated.stock,
    actor,
    reason,
    note,
  });

  return updated;
}

module.exports = { deductItems, restoreItems, restoreOrderStock, adjustStock };
