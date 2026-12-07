// Guest session middleware
// Reads a client-provided session id from the `x-session-id` header (or ?sessionId query).
// Used for guest carts/wishlists so they do not all collide on a single "guest" bucket.

function attachSessionId(req, res, next) {
  const headerValue = req.headers['x-session-id'];
  const queryValue = req.query ? req.query.sessionId : null;
  const bodyValue = req.body ? req.body.sessionId : null;
  const raw = headerValue || queryValue || bodyValue;
  req.sessionId = raw ? String(raw) : null;
  next();
}

module.exports = { attachSessionId };
