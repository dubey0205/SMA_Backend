'use strict';

/**
 * Authentication middleware (skeleton).
 *
 * Reads a Bearer token and, if valid, attaches the resolved session to
 * `req.authSession` ({ userId, schoolId }). It does NOT block unauthenticated
 * requests — that is `requireAuth`'s job — so public routes (login, health)
 * still pass through. The School Context resolver runs next and turns the
 * session into the full request context.
 *
 * @param {import('./AuthService')} authService
 */
function createAuthMiddleware(authService) {
  return function authenticate(req, _res, next) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    if (token) {
      const session = authService.verify(token);
      if (session) {
        req.authSession = session;
        req.authToken = token;
      }
    }
    next();
  };
}

/** Guard that requires an authenticated session. */
function requireAuth(req, res, next) {
  if (!req.authSession) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
      data: null,
      meta: { code: 'UNAUTHORIZED' },
    });
  }
  next();
}

module.exports = { createAuthMiddleware, requireAuth };
