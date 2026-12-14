// Minimal in-memory rate limiter for sensitive endpoints.
// Intended as a lightweight abuse guard for this single-instance API.
// For multi-instance deployments, replace the store with Redis.

function rateLimit({ windowMs = 60 * 1000, max = 30, message = 'Too many requests, please try again later.' } = {}) {
  const hits = new Map();

  function prune(now) {
    if (hits.size < 5000) return;
    for (const [key, entry] of hits) {
      if (entry.reset <= now) hits.delete(key);
    }
  }

  return function rateLimiter(req, res, next) {
    const now = Date.now();
    prune(now);

    // The storefront reaches the API through the Next.js proxy, so req.ip is the
    // proxy address (shared by all visitors). Prefer the per-browser session id
    // so one client cannot exhaust the limit for everyone, and fall back to IP
    // for direct/server callers.
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    // Only key on a client-provided/stable session id. A freshly generated one
    // would give every cookieless request its own bucket and defeat the limit.
    const useSession = req.sessionId && req.sessionSource !== 'generated';
    const key = useSession ? `sess:${req.sessionId}` : `ip:${ip}`;
    let entry = hits.get(key);

    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;

    if (entry.count > max) {
      const retryAfter = Math.max(1, Math.ceil((entry.reset - now) / 1000));
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({ status: 'error', message });
    }

    return next();
  };
}

module.exports = { rateLimit };
