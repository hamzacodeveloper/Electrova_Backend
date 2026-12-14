// Shared helpers for HTTP-level Jest tests. Not a test file itself.

const express = require('express');
const jwt = require('jsonwebtoken');

function buildApp(mountPath, router) {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.sessionId = req.get('x-session-id');
    next();
  });
  app.use(mountPath, router);
  app.use((err, req, res, next) => {
    const status = err.statusCode || err.status || 500;
    const message =
      status >= 500 && process.env.NODE_ENV !== 'development'
        ? 'Internal server error'
        : err.message;
    res.status(status).json({ status: 'error', message, error: message });
  });
  return app;
}

// A minimal Mongoose query stand-in: every chain method returns the same
// thenable, so controllers that `await Model.find(...).sort().limit()` work.
function queryChain(value) {
  const chain = {};
  for (const method of ['select', 'sort', 'skip', 'limit', 'populate', 'lean']) {
    chain[method] = jest.fn(() => chain);
  }
  chain.then = (resolve, reject) => Promise.resolve(value).then(resolve, reject);
  return chain;
}

function tokenFor(id, secret) {
  return jwt.sign({ id }, secret);
}

module.exports = { buildApp, queryChain, tokenFor };
