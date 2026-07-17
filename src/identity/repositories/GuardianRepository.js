'use strict';

const BaseMockRepository = require('../../repositories/mock/BaseMockRepository');

/**
 * GuardianRepository (mock). Guardians belong to a School; tenant-scoped.
 * The Guardian is the officially responsible contact (docs/domain/guardian.md).
 * @extends {BaseMockRepository<import('../entities').GuardianEntity>}
 */
class GuardianRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'guardians');
  }
}

module.exports = GuardianRepository;
