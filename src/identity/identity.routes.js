'use strict';

const express = require('express');
const { requirePermission } = require('./authorization/requirePermission');

/**
 * Identity routes. Read-only surface for the identity foundation. Every route
 * requires an authenticated, resolved context; user/guardian listings also
 * demonstrate the authorization skeleton via `requirePermission`.
 *
 * @param {object} deps
 * @param {import('./IdentityController')} deps.controller
 * @param {Function} deps.requireAuth
 * @param {import('./authorization/AuthorizationService')} deps.authorizationService
 */
function createIdentityRouter({ controller, requireAuth, authorizationService }) {
  const router = express.Router();
  router.use(requireAuth);

  const canViewStaff = requirePermission(authorizationService, 'view_staff');
  const canManageUsers = requirePermission(authorizationService, 'manage_users');
  const canViewStudents = requirePermission(authorizationService, 'view_students');

  router.get('/context', controller.getContext);
  router.get('/school', controller.currentSchool);
  router.get('/campuses', controller.listCampuses);
  router.get('/academic-years', controller.listAcademicYears);
  router.get('/roles', canViewStaff, controller.listRoles);
  router.get('/permissions', canViewStaff, controller.listPermissions);
  router.get('/users', canManageUsers, controller.listUsers);
  router.get('/users/:id', canManageUsers, controller.getUser);
  router.get('/guardians', canViewStudents, controller.listGuardians);

  return router;
}

module.exports = { createIdentityRouter };
