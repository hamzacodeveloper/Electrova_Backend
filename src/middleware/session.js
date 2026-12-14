// Guest session middleware.
//
// A guest session id is accepted only from the `x-session-id` header (the Next
// frontend keeps it in localStorage) or from the server-issued `guestSession`
// cookie. Query/body values are deliberately ignored so a request cannot read
// or mutate another guest's cart/wishlist by supplying a known id.
//
// When no valid id is present the server mints a random one and sets it as an
// httpOnly cookie, avoiding a shared "guest" bucket for direct API callers.

const crypto = require('crypto');

const SESSION_COOKIE = 'guestSession';
const SESSION_PATTERN = /^[A-Za-z0-9._-]{8,128}$/;

function attachSessionId(req, res, next) {
  const headerValue = req.headers['x-session-id'];
  let sessionId = null;
  let source = 'generated';

  if (typeof headerValue === 'string' && SESSION_PATTERN.test(headerValue.trim())) {
    sessionId = headerValue.trim();
    source = 'header';
  }

  if (!sessionId && req.cookies) {
    const cookieValue = String(req.cookies[SESSION_COOKIE] || '');
    if (SESSION_PATTERN.test(cookieValue)) {
      sessionId = cookieValue;
      source = 'cookie';
    }
  }

  if (!sessionId) {
    sessionId = crypto.randomUUID();
    res.cookie(SESSION_COOKIE, sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: '/',
    });
  }

  req.sessionId = sessionId;
  req.sessionSource = source;
  next();
}

module.exports = { attachSessionId, SESSION_COOKIE };
