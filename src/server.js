const mongoose = require('mongoose');
require('./config/env.js');
require('./config/database.js');

const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const app = express();

// Security middleware
app.use(helmet());
app.use(helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }));

// CORS (must be registered before routes and preflight handling)
app.use(require('./config/cors.js'));

// Parse JSON bodies (limit to 10kb to prevent abuse)
app.use(express.json({ limit: '10kb' }));

// Parse URL-encoded bodies
app.use(express.urlencoded({ extended: false, limit: '10kb' }));

// Parse cookies (used for JWT cookie fallback)
app.use(cookieParser());

// Attach guest session id (x-session-id header / ?sessionId)
const { attachSessionId } = require('./middleware/session');
app.use(attachSessionId);

// HTTP request logging (dev in development, combined in production)
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Health check endpoint
app.get('/api/v1/health', (req, res) => {
  const dbStatus = mongoose.connection.readyState;
  const dbState = dbStatus === 1 ? 'connected' : dbStatus === 2 ? 'connecting' : dbStatus === 3 ? 'disconnecting' : 'disconnected';

  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    database: {
      status: dbState,
      // Avoid exposing connection details outside development.
      ...(process.env.NODE_ENV === 'development'
        ? { host: mongoose.connection.host, name: mongoose.connection.name }
        : {}),
    },
  });
});

// Mount API v1 routes
app.use('/api/v1/products', require('./routes/productRoutes'));
app.use('/api/v1/categories', require('./routes/categoryRoutes'));
app.use('/api/v1/banners', require('./routes/bannerRoutes'));
app.use('/api/v1/auth', require('./routes/authRoutes'));
app.use('/api/v1/cart', require('./routes/cartRoutes'));
app.use('/api/v1/wishlist', require('./routes/wishlistRoutes'));
app.use('/api/v1/coupons', require('./routes/couponRoutes'));
app.use('/api/v1/orders', require('./routes/orderRoutes'));
app.use('/api/v1/reviews', require('./routes/reviewRoutes'));
app.use('/api/v1/contact', require('./routes/contactRoutes'));
app.use('/api/v1/newsletter', require('./routes/newsletterRoutes'));
app.use('/api/v1/admin', require('./routes/adminIndex'));

// 404 handler for API routes (catch-all after mounted routes)
app.use('/api/v1/*', (req, res) => {
  res.status(404).json({ status: 'error', message: 'API endpoint not found', error: 'API endpoint not found' });
});

// General 404 handler
app.use((req, res) => {
  res.status(404).json({ status: 'error', message: 'Route not found', error: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  const status = err.statusCode || err.status || 500;

  // Expected client errors (4xx) are not server failures; avoid noisy logs.
  if (status >= 500) {
    console.error('dY"� Unhandled error:', err.stack || err.message);
  }

  // Preserve useful 4xx validation messages in every environment; never leak
  // internal 5xx details outside development.
  const message =
    status >= 500 && process.env.NODE_ENV !== 'development'
      ? 'Internal server error'
      : err.message;

  res.status(status).json({ status: 'error', message, error: message });
});

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 4000;

let server;

async function startServer() {
  try {
    // Connect to MongoDB first
    await require('./config/database.js').connectDB();

    server = app.listen(PORT, () => {
      console.log(`🚀 Electrova backend running at http://localhost:${PORT}`);
      console.log(`🌐 Environment: ${process.env.NODE_ENV}`);
      console.log(`📍 API base: http://localhost:${PORT}/api/v1`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
}

async function stopServer() {
  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await require('./config/database.js').disconnectDB();
    console.log('🛑 Server stopped');
  } catch (error) {
    console.error('❌ Error stopping server:', error.message);
  }
}

module.exports = { app, startServer, stopServer };

startServer();