// Admin user management controller
// Routes: /api/v1/admin/users

const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const Order = require('../models/Order');
const { paginationFromQuery, sortFromQuery, escapeRegex, isNonEmptyString, isValidObjectId } = require('../utils/validation');
const { validateUserUpdate, validateUserDeactivate } = require('../validators/userValidator');
const { logAdminAction } = require('../utils/audit');

const SAFE_SELECT = '-password -passwordResetToken -passwordResetExpires';

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    verified: user.verified,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

async function countActiveAdmins(excludeId) {
  const filter = { role: 'admin', status: 'active' };
  if (excludeId) filter._id = { $ne: excludeId };
  return User.countDocuments(filter);
}

const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginationFromQuery(req.query);
  const filter = {};

  if (isNonEmptyString(req.query.q)) {
    const regex = new RegExp(escapeRegex(req.query.q.trim()), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }
  if (isNonEmptyString(req.query.role)) filter.role = req.query.role;
  if (isNonEmptyString(req.query.status)) filter.status = req.query.status;

  const sort = sortFromQuery(req.query.sort, ['createdAt', 'name', 'email', 'role'], { createdAt: -1 });

  const [users, total] = await Promise.all([
    User.find(filter).select(SAFE_SELECT).sort(sort).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  res.json({
    status: 'success',
    count: users.length,
    total,
    page,
    limit,
    data: users.map(publicUser),
  });
});

const getUser = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', message: 'User not found' });
  }
  const user = await User.findById(req.params.id).select(SAFE_SELECT);
  if (!user) return res.status(404).json({ status: 'error', message: 'User not found' });

  const stats = await Order.aggregate([
    { $match: { user: user._id, status: { $ne: 'cancelled' } } },
    {
      $group: {
        _id: '$currency',
        orders: { $sum: 1 },
        total: { $sum: '$grandTotal' },
      },
    },
  ]);

  res.json({
    status: 'success',
    data: {
      ...publicUser(user),
      orderStats: stats.map((entry) => ({ currency: entry._id, orders: entry.orders, total: entry.total })),
    },
  });
});

const updateUser = asyncHandler(async (req, res) => {
  const errors = validateUserUpdate(req.body);
  if (errors.length) return res.status(400).json({ status: 'error', message: errors[0] });

  if (!isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', message: 'User not found' });
  }
  const user = await User.findById(req.params.id).select(SAFE_SELECT);
  if (!user) return res.status(404).json({ status: 'error', message: 'User not found' });

  const isSelf = String(user._id) === String(req.user._id);
  const nextRole = req.body.role !== undefined ? req.body.role : user.role;
  const nextStatus = req.body.status !== undefined ? req.body.status : user.status;

  if (isSelf && (nextRole !== 'admin' || nextStatus !== 'active')) {
    return res.status(400).json({ status: 'error', message: 'You cannot demote or deactivate your own account' });
  }

  const losingAdmin = user.role === 'admin' && (nextRole !== 'admin' || nextStatus !== 'active');
  if (losingAdmin) {
    const otherAdmins = await countActiveAdmins(user._id);
    if (otherAdmins === 0) {
      return res.status(400).json({ status: 'error', message: 'Cannot remove the last active admin' });
    }
  }

  const before = { name: user.name, role: user.role, status: user.status, verified: user.verified };
  if (req.body.name !== undefined) user.name = req.body.name;
  if (req.body.role !== undefined) user.role = req.body.role;
  if (req.body.status !== undefined) user.status = req.body.status;
  if (req.body.verified !== undefined) user.verified = req.body.verified;
  user.updatedAt = new Date();
  await user.save();

  await logAdminAction(req, {
    action: 'user.update',
    entity: 'User',
    entityId: user._id,
    before,
    after: { name: user.name, role: user.role, status: user.status, verified: user.verified },
  });

  res.json({ status: 'success', data: publicUser(user) });
});

const deactivateUser = asyncHandler(async (req, res) => {
  const errors = validateUserDeactivate(req.body || {});
  if (errors.length) return res.status(400).json({ status: 'error', message: errors[0] });

  if (!isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', message: 'User not found' });
  }
  const user = await User.findById(req.params.id).select(SAFE_SELECT);
  if (!user) return res.status(404).json({ status: 'error', message: 'User not found' });

  if (String(user._id) === String(req.user._id)) {
    return res.status(400).json({ status: 'error', message: 'You cannot deactivate your own account' });
  }

  if (user.role === 'admin') {
    const otherAdmins = await countActiveAdmins(user._id);
    if (otherAdmins === 0) {
      return res.status(400).json({ status: 'error', message: 'Cannot deactivate the last active admin' });
    }
  }

  const nextStatus = req.body.status || 'inactive';
  const before = { status: user.status };
  user.status = nextStatus;
  user.updatedAt = new Date();
  await user.save();

  await logAdminAction(req, {
    action: 'user.deactivate',
    entity: 'User',
    entityId: user._id,
    before,
    after: { status: user.status },
  });

  res.json({ status: 'success', data: publicUser(user) });
});

const deleteUser = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    return res.status(404).json({ status: 'error', message: 'User not found' });
  }
  const user = await User.findById(req.params.id).select(SAFE_SELECT);
  if (!user) return res.status(404).json({ status: 'error', message: 'User not found' });

  if (String(user._id) === String(req.user._id)) {
    return res.status(400).json({ status: 'error', message: 'You cannot delete your own account' });
  }

  if (user.role === 'admin') {
    const otherAdmins = await countActiveAdmins(user._id);
    if (otherAdmins === 0) {
      return res.status(400).json({ status: 'error', message: 'Cannot delete the last active admin' });
    }
  }

  user.status = 'inactive';
  user.updatedAt = new Date();
  await user.save();

  await logAdminAction(req, {
    action: 'user.delete',
    entity: 'User',
    entityId: user._id,
    before: { email: user.email, role: user.role, status: user.status },
  });

  res.json({ status: 'success', message: 'User deactivated' });
});

module.exports = { listUsers, getUser, updateUser, deactivateUser, deleteUser };
