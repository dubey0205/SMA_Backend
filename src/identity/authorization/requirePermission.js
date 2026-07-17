'use strict';

/**
 * requirePermission — route guard factory.
 *
 * Rejects a request whose resolved context lacks the given permission. Reads the
 * permissions attached by the School Context resolver, and decides via the
 * AuthorizationService so the rule lives in one place.
 *
 * @param {import('./AuthorizationService')} authorizationService
 * @param {string} permission
 */
function requirePermission(authorizationService, permission) {
  return function check(req, res, next) {
    if (!req.context || !req.authSession) {
      return res.status(401).json({ success: false, message: 'Authentication required', data: null, meta: { code: 'UNAUTHORIZED' } });
    }
    if (!authorizationService.can(req.context, permission)) {
      return res.status(403).json({
        success: false,
        message: `Missing permission: ${permission}`,
        data: null,
        meta: { code: 'FORBIDDEN', required: permission },
      });
    }
    next();
  };
}

module.exports = { requirePermission };
