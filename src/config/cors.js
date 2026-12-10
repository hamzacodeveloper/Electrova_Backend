// CORS configuration. The Next.js storefront proxies most requests same-origin,
// but direct browser calls (and guest session headers) must also be allowed.
const cors = require('cors');

const allowedOrigins = (process.env.FRONTEND_ORIGIN || 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

module.exports = cors({
  origin(origin, callback) {
    // Allow same-origin/server-to-server requests that send no Origin header.
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    // Reject by omitting the CORS headers instead of raising a 500.
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'x-session-id'],
  credentials: true,
  maxAge: 86400,
});
