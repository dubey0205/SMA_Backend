'use strict';

const { fromRequest } = require('../context/RequestContext');

/**
 * School Context resolver (STEP 4 of the platform).
 *
 * Runs after authentication and turns "who is calling" + "which tenant" into a
 * single resolved context attached to `req.context`, available EVERYWHERE
 * downstream. Every request therefore resolves:
 *   schoolId · campusId · academicYearId · authenticatedUser · role · permissions
 *
 * Resolution order:
 *  1. Header/tenant baseline (schoolId/campusId/academicYearId) — supports login
 *     and public calls before a session exists.
 *  2. If authenticated, the user's own School is authoritative, and role +
 *     permissions are resolved from the identity Role records.
 *  3. The current Academic Year is resolved when the caller did not pin one.
 *
 * Built as a factory so its identity-service dependencies are injected (no
 * globals, fully testable).
 *
 * @param {object} deps
 * @param {import('../../identity/services/UserService')} deps.userService
 * @param {import('../../identity/services/RoleService')} deps.roleService
 * @param {import('../../identity/services/AcademicYearService')} deps.academicYearService
 */
function createSchoolContext({ userService, roleService, academicYearService }) {
  return async function resolveSchoolContext(req, _res, next) {
    try {
      const ctx = fromRequest(req);
      ctx.requestId = req.requestId || ctx.requestId || null;
      ctx.permissions = [];
      ctx.authenticatedUser = null;

      if (req.authSession) {
        ctx.schoolId = req.authSession.schoolId;
        ctx.userId = req.authSession.userId;

        let user = null;
        try {
          user = await userService.getById(ctx, ctx.userId);
        } catch {
          user = null; // stale session → fall through as unauthenticated
        }

        if (user) {
          ctx.role = user.role;
          ctx.campusId = user.campusId ?? ctx.campusId ?? null;
          ctx.authenticatedUser = {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
          };
          ctx.permissions = await roleService.resolvePermissions(ctx, user.role);
        } else {
          ctx.userId = null;
        }
      }

      // Resolve the current Academic Year when the caller did not pin one.
      if (ctx.schoolId && !ctx.academicYearId) {
        try {
          const ay = await academicYearService.current(ctx);
          ctx.academicYearId = ay ? ay.id : null;
        } catch {
          ctx.academicYearId = null;
        }
      }

      req.context = ctx;
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = { createSchoolContext };
