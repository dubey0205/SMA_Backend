'use strict';

const CrudReadService = require('./CrudReadService');

/**
 * GuardianService — Guardian Profiles for the current School.
 *
 * FD-001: the Guardian Profile is the identity record attached to a User holding
 * the Guardian role, linked to a Student by a Relationship.
 */
class GuardianService extends CrudReadService {
  constructor({ repository, logger }) {
    super({ repository, entityName: 'Guardian', searchFields: ['firstName', 'lastName', 'email', 'phone'], logger });
  }

  /** Create a Guardian Profile (used when an admission provisions guardian access). */
  async createProfile(ctx, data) {
    return this.repository.create(ctx, data);
  }

  /** Profiles linked to a given User account (one person may guard several students). */
  async findByUser(ctx, userId) {
    const { items } = await this.repository.list(ctx, { limit: 1000 });
    return items.filter((g) => g.userId === userId);
  }
}

module.exports = GuardianService;
