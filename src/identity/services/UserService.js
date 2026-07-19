'use strict';

const CrudReadService = require('./CrudReadService');

/**
 * UserService — read access to User accounts + the lookups the authentication
 * skeleton needs. No password handling lives here; that is the AuthService's job.
 */
class UserService extends CrudReadService {
  constructor({ repository, logger }) {
    super({ repository, entityName: 'User', searchFields: ['firstName', 'lastName', 'email'], logger });
  }

  /** Find an active user by email within the tenant. */
  async findByEmail(ctx, email) {
    return this.repository.findByEmail(ctx, email);
  }

  /** Record a successful login timestamp. */
  async markLogin(ctx, userId, when) {
    return this.repository.update(ctx, userId, { lastLogin: when });
  }

  /**
   * Create a user account within the tenant. Email is unique per School, so a
   * duplicate is rejected rather than silently overwritten.
   */
  async createUser(ctx, data) {
    const existing = await this.repository.findByEmail(ctx, data.email);
    this.ensure(!existing, 'A user with this email already exists in this school', 409, 'USER_EMAIL_EXISTS');
    return this.repository.create(ctx, data);
  }
}

module.exports = UserService;
