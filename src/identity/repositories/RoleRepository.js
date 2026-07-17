'use strict';

const BaseMockRepository = require('../../repositories/mock/BaseMockRepository');

/**
 * RoleRepository (mock). Roles are per-School so grants can be configured per
 * tenant (DECISIONS.md D-010). Tenant-scoped by schoolId.
 * @extends {BaseMockRepository<import('../entities').RoleEntity>}
 */
class RoleRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'roles');
  }
}

module.exports = RoleRepository;
