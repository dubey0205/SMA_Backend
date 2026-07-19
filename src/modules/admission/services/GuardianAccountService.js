'use strict';

const BaseService = require('../../../shared/service/BaseService');
const { UserRole } = require('../../../domain/enums');

/**
 * GuardianAccountService — creates the Guardian's access on admission.
 *
 * FD-001 identity model: **User → Role = Guardian → Guardian Profile →
 * Relationship**. The GuardianProfile is the identity module's guardian record —
 * it is reused, never duplicated in this module.
 *
 * Sibling case: if a User already exists for that email within the tenant, the
 * account is reused and a new Guardian Profile is linked to it (one person, one
 * account, many children).
 */
class GuardianAccountService extends BaseService {
  /**
   * @param {object} deps
   * @param {import('../../../identity/services/UserService')} deps.userService
   * @param {import('../../../identity/services/GuardianService')} deps.guardianService
   */
  constructor({ userService, guardianService, logger }) {
    super({ logger });
    this.userService = userService;
    this.guardianService = guardianService;
  }

  /**
   * @returns {Promise<{ userId: string, guardianProfileId: string, reusedAccount: boolean, email: string }>}
   */
  async createFor(ctx, { applicant, studentId }) {
    const g = applicant.guardian;

    let user = await this.userService.findByEmail(ctx, g.email);
    const reusedAccount = Boolean(user);
    if (!user) {
      user = await this.userService.createUser(ctx, {
        email: g.email,
        firstName: g.firstName,
        lastName: g.lastName,
        role: UserRole.GUARDIAN,
        phone: g.phone || null,
        isActive: true,
      });
    }

    const profile = await this.guardianService.createProfile(ctx, {
      userId: user.id,
      firstName: g.firstName,
      lastName: g.lastName,
      relationship: g.relationship,
      email: g.email,
      phone: g.phone || null,
      isPrimary: true, // FD-002: exactly one Primary Guardian per Student
      studentId,
    });

    return { userId: user.id, guardianProfileId: profile.id, reusedAccount, email: g.email };
  }
}

module.exports = GuardianAccountService;
