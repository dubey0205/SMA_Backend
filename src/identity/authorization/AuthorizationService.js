'use strict';

/**
 * AuthorizationService — AUTHORIZATION SKELETON.
 *
 * Answers "may this context perform this action?" from the permissions resolved
 * onto the request by the School Context resolver. The wildcard 'all' grants
 * everything (Admin). This is the single decision point for permission checks;
 * the `requirePermission` middleware and, later, services call it.
 *
 * Skeleton scope: flat permission keys only. Resource-level rules, ownership
 * checks, and separation-of-duties (flagged in the domain report) come later.
 */
class AuthorizationService {
  /** @param {{ permissions?: string[] }} context @param {string} permission */
  can(context, permission) {
    const perms = (context && context.permissions) || [];
    return perms.includes('all') || perms.includes(permission);
  }

  /** Throw-style assertion for use inside services. */
  assert(context, permission) {
    if (!this.can(context, permission)) {
      const AppError = require('../../shared/http/AppError');
      throw AppError.forbidden(`Missing permission: ${permission}`);
    }
  }
}

module.exports = AuthorizationService;
