'use strict';

const BaseMockRepository = require('../../repositories/mock/BaseMockRepository');

/**
 * CampusRepository (mock). Campuses belong to a School; tenant-scoped by schoolId.
 * @extends {BaseMockRepository<import('../entities').CampusEntity>}
 */
class CampusRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'campuses');
  }
}

module.exports = CampusRepository;
