'use strict';

const BaseController = require('../shared/http/BaseController');

/**
 * IdentityController — thin read adapter for the identity foundation.
 *
 * Delegates to the per-entity identity services (School, Campus, Academic Year,
 * Role, Permission, User, Guardian) and formats the standard envelope. All
 * business logic lives in those services; this controller only wires HTTP to
 * them (Controller → Service → Repository).
 */
class IdentityController extends BaseController {
  /**
   * @param {object} deps  the identity services, keyed by name
   */
  constructor(deps) {
    super();
    this.services = deps;
    for (const m of ['getContext', 'currentSchool', 'listCampuses', 'listAcademicYears', 'listRoles', 'listPermissions', 'listUsers', 'getUser', 'listGuardians']) {
      this[m] = this.handler(this[m]);
    }
  }

  /** The resolved School Context for this request (verification + frontend use). */
  async getContext(req, res) {
    const c = req.context;
    this.ok(res, {
      schoolId: c.schoolId,
      campusId: c.campusId,
      academicYearId: c.academicYearId,
      user: c.authenticatedUser,
      role: c.role,
      permissions: c.permissions,
    }, 'Resolved school context');
  }

  async currentSchool(req, res) {
    this.ok(res, await this.services.schoolService.current(req.context), 'Current school');
  }

  async listCampuses(req, res) {
    this.paginated(res, await this.services.campusService.list(req.context, req.query), 'Campuses');
  }

  async listAcademicYears(req, res) {
    this.paginated(res, await this.services.academicYearService.list(req.context, req.query), 'Academic years');
  }

  async listRoles(req, res) {
    this.paginated(res, await this.services.roleService.list(req.context, req.query), 'Roles');
  }

  async listPermissions(req, res) {
    this.paginated(res, await this.services.permissionService.list(req.context, req.query), 'Permissions');
  }

  async listUsers(req, res) {
    this.paginated(res, await this.services.userService.list(req.context, req.query), 'Users');
  }

  async getUser(req, res) {
    this.ok(res, await this.services.userService.getById(req.context, req.params.id), 'User');
  }

  async listGuardians(req, res) {
    this.paginated(res, await this.services.guardianService.list(req.context, req.query), 'Guardians');
  }
}

module.exports = IdentityController;
