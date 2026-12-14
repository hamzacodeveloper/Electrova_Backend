// Auth controller for Electrova eCommerce backend
// Handles: register, login, logout, refresh session, forgot password, reset password, get current user

const User = require('../models/User');
const asyncHandler = require('express-async-handler');
const validator = require('validator');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const ErrorResponse = require('../utils/errorResponse');
const { validatePasswordStrength } = require('../utils/passwordPolicy');
const {
  sendPasswordResetEmail,
  sendPasswordChangedEmail,
} = require('../utils/sendEmail');

// Generic message used for every forgot-password response so the endpoint
// never reveals whether an email is registered.
const GENERIC_RESET_MESSAGE =
  "If an account exists for that email, your request has been received. If you don't receive a reset email, please try again later or contact support.";

function buildResetUrl(resetToken) {
  const url = new URL('/reset-password', process.env.FRONTEND_URL);
  url.searchParams.set('token', resetToken);
  return url.toString();
}

function clearAuthCookies(res) {
  const cookieOptions = {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
  };
  res.cookie('token', 'none', cookieOptions);
  res.cookie('refreshToken', 'none', cookieOptions);
}

// @desc    Register user
// @route   POST /api/v1/auth/register
// @access  Public
const register = asyncHandler(async (req, res, next) => {
  const { name, email, password } = req.body;

  // Validate required fields and types (prevents query/operator injection)
  if (
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !name.trim() ||
    !email.trim() ||
    !password
  ) {
    return next(new ErrorResponse('Please provide name, email and password', 400));
  }

  // Validate email format
  if (!validator.isEmail(email)) {
    return next(new ErrorResponse('Please provide a valid email address', 400));
  }

  // Validate password strength (matches reset/change policy)
  const strength = validatePasswordStrength(password);
  if (!strength.valid) {
    return next(new ErrorResponse(strength.message, 400));
  }

  const normalizedEmail = email.toLowerCase().trim();

  // Check if user already exists
  const userExists = await User.findOne({ email: normalizedEmail });

  if (userExists) {
    return next(new ErrorResponse('Email already registered', 400));
  }

  // Create user. Roles are never accepted from the client: public
  // registration always creates a standard user account.
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    role: 'user',
  });

  // Generate token and send response
  sendTokenResponse(user, 201, res);
});

// @desc    Login user
// @route   POST /api/v1/auth/login
// @access  Public
const login = asyncHandler(async (req, res, next) => {
  const { email, password } = req.body;

  // Validate email and password
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return next(new ErrorResponse('Please provide email and password', 400));
  }

  // Check if user exists
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

  if (!user) {
    return next(new ErrorResponse('Invalid credentials', 401));
  }

  // Verify password
  const isMatch = await user.comparePassword(password);

  if (!isMatch) {
    return next(new ErrorResponse('Invalid credentials', 401));
  }

  // Generate token and send response
  sendTokenResponse(user, 200, res);
});

// @desc    Get current logged in user
// @route   GET /api/v1/auth/me
// @access  Private
const getCurrentUser = asyncHandler(async (req, res, next) => {
  res.status(200).json({
    success: true,
    data: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      verified: req.user.verified,
    },
  });
});

// @desc    Logout user / clear cookie
// @route   GET /api/v1/auth/logout
// @access  Private
const logout = asyncHandler(async (req, res, next) => {
  // Clear both auth cookies
  const cookieOptions = {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
  };
  res.cookie('token', 'none', cookieOptions);
  res.cookie('refreshToken', 'none', cookieOptions);

  res.status(200).json({
    success: true,
    data: {},
  });
});

// @desc    Forgot password
// @route   POST /api/v1/auth/forgot-password
// @access  Public
const forgotPassword = asyncHandler(async (req, res, next) => {
  const { email } = req.body;

  if (typeof email !== 'string' || !validator.isEmail(email)) {
    return next(new ErrorResponse('Please provide a valid email address', 400));
  }

  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail });

  // Always respond with the same generic payload, whether or not the account
  // exists. The raw token is only sent through the configured email service.
  const response = {
    success: true,
    message: GENERIC_RESET_MESSAGE,
  };

  if (user && user.status === 'active') {
    const resetToken = user.getResetPasswordToken();
    await user.save({ validateBeforeSave: false });

    const resetUrl = buildResetUrl(resetToken);
    const emailResult = await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl,
      expiresInMinutes: 30,
    });

    if (!emailResult.delivered) {
      try {
        await User.updateOne(
          { _id: user._id, passwordResetToken: user.passwordResetToken },
          { $unset: { passwordResetToken: 1, passwordResetExpires: 1 } }
        );
      } catch (error) {
        console.error('Unable to clear an undelivered password reset token:', error.message);
      }
    }
  }

  res.status(200).json(response);
});

// @desc    Validate a password reset token (used before rendering the form)
// @route   POST /api/v1/auth/reset-password/validate
// @access  Public
const validateResetPasswordToken = asyncHandler(async (req, res, next) => {
  const resetToken = req.body?.token;

  if (typeof resetToken !== 'string' || !/^[a-f0-9]{64}$/i.test(resetToken)) {
    return next(new ErrorResponse('Invalid or expired reset token', 400));
  }

  const hashedToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() },
    status: 'active',
  });

  if (!user) {
    return next(new ErrorResponse('Invalid or expired reset token', 400));
  }

  res.status(200).json({
    success: true,
    data: { valid: true },
  });
});

// @desc    Reset password
// @route   PUT /api/v1/auth/reset-password
// @access  Public
const resetPassword = asyncHandler(async (req, res, next) => {
  const resetToken = req.body?.token;

  if (typeof resetToken !== 'string' || !/^[a-f0-9]{64}$/i.test(resetToken)) {
    return next(new ErrorResponse('Invalid or expired reset token', 400));
  }

  // Hash the submitted token and match an unexpired, active account.
  const hashedToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() },
    status: 'active',
  });

  if (!user) {
    return next(new ErrorResponse('Invalid or expired reset token', 400));
  }

  const { password, confirmPassword } = req.body;
  if (typeof password !== 'string' || password !== confirmPassword) {
    return next(new ErrorResponse('Passwords do not match', 400));
  }

  const strength = validatePasswordStrength(password);
  if (!strength.valid) {
    return next(new ErrorResponse(strength.message, 400));
  }

  // Hash before the conditional update; clearing the matching token atomically
  // ensures concurrent requests cannot consume the same reset link twice.
  const hashedPassword = await bcrypt.hash(password, 12);
  const updatedUser = await User.findOneAndUpdate(
    {
      _id: user._id,
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() },
      status: 'active',
    },
    {
      $set: { password: hashedPassword },
      $unset: { passwordResetToken: 1, passwordResetExpires: 1 },
    },
    { new: true, runValidators: true }
  );
  if (!updatedUser) {
    return next(new ErrorResponse('Invalid or expired reset token', 400));
  }

  // Best-effort confirmation email (does not fail the reset).
  await sendPasswordChangedEmail({ to: updatedUser.email, name: updatedUser.name });

  // Do not log the user in automatically: the UI redirects to Sign In.
  clearAuthCookies(res);

  res.status(200).json({
    success: true,
    message: 'Your password has been reset successfully. Please sign in.',
  });
});

// @desc    Change password for the authenticated user
// @route   PUT /api/v1/auth/change-password
// @access  Private
const changePassword = asyncHandler(async (req, res, next) => {
  const { currentPassword, newPassword, confirmPassword } = req.body || {};

  if (
    typeof currentPassword !== 'string' ||
    typeof newPassword !== 'string' ||
    typeof confirmPassword !== 'string' ||
    !currentPassword ||
    !newPassword ||
    !confirmPassword
  ) {
    return next(new ErrorResponse('Please complete all password fields', 400));
  }

  if (newPassword !== confirmPassword) {
    return next(new ErrorResponse('Passwords do not match', 400));
  }

  const strength = validatePasswordStrength(newPassword);
  if (!strength.valid) {
    return next(new ErrorResponse(strength.message, 400));
  }

  const user = await User.findById(req.user.id).select('+password');
  if (!user || user.status !== 'active') {
    return next(new ErrorResponse('Unable to change password for this account', 401));
  }

  const currentPasswordMatches = await user.comparePassword(currentPassword);
  if (!currentPasswordMatches) {
    return next(new ErrorResponse('Current password is incorrect', 400));
  }

  const passwordIsUnchanged = await user.comparePassword(newPassword);
  if (passwordIsUnchanged) {
    return next(
      new ErrorResponse('New password must be different from your current password', 400)
    );
  }

  user.password = newPassword;
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Your password has been updated successfully.',
  });
});

// @desc    Refresh access token
// @route   POST /api/v1/auth/refresh-token
// @access  Private
const refreshToken = asyncHandler(async (req, res, next) => {
  let refreshToken = req.body.refreshToken;
  if (!refreshToken && req.cookies && req.cookies.refreshToken) {
    refreshToken = req.cookies.refreshToken;
  }

  if (!refreshToken) {
    return next(new ErrorResponse('No refresh token provided', 401));
  }

  try {
    // Verify refresh token
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET);

    // Only tokens explicitly minted as refresh tokens are accepted here.
    if (decoded.type !== 'refresh') {
      return next(new ErrorResponse('Invalid refresh token', 401));
    }

    // Find user
    const user = await User.findById(decoded.id);

    if (!user) {
      return next(new ErrorResponse('No user found with this token', 401));
    }

    // Check if user is active
    if (user.status !== 'active') {
      return next(new ErrorResponse('User account is disabled', 401));
    }

    // Generate new access token and re-issue the httpOnly cookie so the
    // client's retry succeeds instead of looping on 401.
    const accessToken = user.getSignedJwtToken();
    setAccessCookie(res, accessToken);

    res.status(200).json({
      success: true,
      data: {},
    });
  } catch (err) {
    return next(new ErrorResponse('Invalid refresh token', 401));
  }
});

// Helper: Set the short-lived access-token cookie.
function setAccessCookie(res, token) {
  const cookieExpiresInDays = Number(process.env.JWT_COOKIE_EXPIRES_IN) || 7;
  res.cookie('token', token, {
    expires: new Date(Date.now() + cookieExpiresInDays * 24 * 60 * 60 * 1000),
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
  });
}

// Helper: Send JWT token as cookie
const sendTokenResponse = (user, statusCode, res) => {
  // Create token
  const token = user.getSignedJwtToken();

  // Create refresh token
  const refreshToken = user.getSignedRefreshToken();

  // Set access cookie
  setAccessCookie(res, token);

  // Set refresh cookie
  const refreshCookieOptions = {
    expires: new Date(
      Date.now() + 30 * 24 * 60 * 60 * 1000
    ),
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
  };

  res
    .status(statusCode)
    .cookie('refreshToken', refreshToken, refreshCookieOptions)
    .json({
      success: true,
      data: {
        // Tokens are delivered only as httpOnly cookies; never expose them to JS.
        ...user.getPublicProfile(),
      },
    });
};

// Export all controllers
module.exports = {
  register,
  login,
  getCurrentUser,
  logout,
  forgotPassword,
  resetPassword,
  validateResetPasswordToken,
  changePassword,
  refreshToken,
};