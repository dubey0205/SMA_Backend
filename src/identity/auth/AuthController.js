'use strict';

const BaseController = require('../../shared/http/BaseController');
const { rules, validateOrThrow } = require('../../shared/validation/Validator');

/**
 * AuthController — thin HTTP adapter for the authentication skeleton. Holds NO
 * business logic: it validates input, calls the AuthService, and formats the
 * standard envelope.
 */
class AuthController extends BaseController {
  /** @param {{ authService: import('./AuthService') }} deps */
  constructor({ authService }) {
    super();
    this.authService = authService;

    this.login = this.handler(this.login);
    this.me = this.handler(this.me);
    this.logout = this.handler(this.logout);
  }

  async login(req, res) {
    const dto = validateOrThrow(
      {
        email: [rules.required(), rules.string(), rules.trim(), rules.lowercase(), rules.email()],
        password: [rules.required(), rules.string()],
      },
      req.body,
    );
    const result = await this.authService.login(req.context, dto);
    this.ok(res, result, 'Signed in');
  }

  /** Return the fully-resolved school context for the signed-in caller. */
  async me(req, res) {
    const c = req.context;
    this.ok(
      res,
      {
        user: c.authenticatedUser,
        role: c.role,
        permissions: c.permissions,
        schoolId: c.schoolId,
        campusId: c.campusId,
        academicYearId: c.academicYearId,
      },
      'Current identity',
    );
  }

  async logout(req, res) {
    this.authService.logout(req.authToken);
    this.ok(res, { loggedOut: true }, 'Signed out');
  }
}

module.exports = AuthController;
