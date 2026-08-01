'use strict';

/**
 * Guard that rejects requests with no tenant. Mount on routes that must be
 * tenant-scoped (i.e. everything except health/auth-bootstrap).
 *
 * The RequestContext itself is attached upstream by `schoolContext` in the
 * global pipeline (see app.js); this guard only asserts it is present.
 */
function requireTenant(req, res, next) {
  if (!req.context || !req.context.schoolId) {
    return res.status(400).json({
      success: false,
      message: 'Request is missing a schoolId (tenant context)',
      data: null,
      meta: { code: 'MISSING_TENANT' },
    });
  }
  next();
}

module.exports = { requireTenant };
