// Authentication & authorization middleware
// Reads a JWT from the Authorization: Bearer header (preferred) or the `token` cookie.
// Populates req.user on success. Never throws for public routes when used as optionalAuth.

const jwt = require('jsonwebtoken');
const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const ErrorResponse = require('../utils/errorResponse');

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  if (req.cookies && req.cookies.token) {
    return req.cookies.token;
  }
  return null;
}

async function resolveUser(token) {
  const decoded = jwt.verify(
    token,
    process.env.JWT_SECRET || 'fallback-secret'
  );
  const user = await User.findById(decoded.id);
  if (!user) return null;
  if (user.status !== 'active') return null;
  return user;
}

// Require a valid authenticated user
const protect = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    return next(new ErrorResponse('Not authorized to access this route', 401));
  }
  try {
    const user = await resolveUser(token);
    if (!user) {
      return next(new ErrorResponse('Not authorized to access this route', 401));
    }
    req.user = user;
    next();
  } catch (err) {
    return next(new ErrorResponse('Not authorized to access this route', 401));
  }
});

// Attach req.user if a valid token exists, but never reject
const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) return next();
  try {
    req.user = await resolveUser(token);
  } catch (err) {
    req.user = null;
  }
  next();
});

// Require an admin role (must run after protect)
function admin(req, res, next) {
  if (req.user && req.user.role === 'admin') return next();
  return next(new ErrorResponse('Not authorized as an admin', 403));
}

module.exports = { protect, optionalAuth, admin, extractToken };
