'use strict';

const BaseMockRepository = require('../../repositories/mock/BaseMockRepository');

/**
 * UserRepository (mock). User accounts belong to a School; tenant-scoped.
 * Adds an email lookup used by the authentication skeleton.
 * @extends {BaseMockRepository<import('../entities').UserEntity>}
 */
class UserRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'users');
  }

  /**
   * Find an active user by email within the tenant. Email is unique per School.
   * @param {import('../../shared/context/RequestContext').RequestContext} ctx
   * @param {string} email
   * @returns {Promise<import('../entities').UserEntity|null>}
   */
  async findByEmail(ctx, email) {
    const target = String(email || '').toLowerCase();
    const rows = this._scoped(ctx);
    return rows.find((u) => String(u.email).toLowerCase() === target) || null;
  }
}

module.exports = UserRepository;
