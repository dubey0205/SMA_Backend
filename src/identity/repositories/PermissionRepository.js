'use strict';

const BaseMockRepository = require('../../repositories/mock/BaseMockRepository');

/**
 * PermissionRepository (mock). The permission catalogue, seeded per School.
 * Tenant-scoped by schoolId.
 * @extends {BaseMockRepository<import('../entities').PermissionEntity>}
 */
class PermissionRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'permissions');
  }
}

module.exports = PermissionRepository;
