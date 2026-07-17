'use strict';

const { fromRequest } = require('../context/RequestContext');

/**
 * Attaches a RequestContext to `req.context` for every request.
 *
 * This is what makes "every request is designed around schoolId / campusId /
 * academicYearId" a structural guarantee rather than a convention. Downstream
 * services receive `req.context` and pass it to repositories, which scope all
 * data access by tenant.
 *
 * In Phase 0 the tenant is read from headers / a mock identity. When real auth
 * lands, the JWT-verify middleware runs first and populates `req.user`, which
 * this middleware prefers.
 */
function tenantContext(req, _res, next) {
  req.context = fromRequest(req);
  next();
}

/**
 * Guard that rejects requests with no tenant. Mount on routes that must be
 * tenant-scoped (i.e. everything except health/auth-bootstrap).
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

module.exports = { tenantContext, requireTenant };
