'use strict';

const BaseMockRepository = require('../../repositories/mock/BaseMockRepository');

/**
 * AdmissionRepository (mock).
 *
 * Extends the tenant-scoped in-memory base; the collection name is the only
 * module-specific detail. When Prisma lands, a PrismaAdmissionRepository under
 * repositories/future-prisma/ implements the same IRepository interface and the
 * container swaps it in — the service below never notices.
 *
 * @extends {BaseMockRepository<import('../../domain/entities').StudentEntity>}
 */
class AdmissionRepository extends BaseMockRepository {
  /** @param {import('../../database/InMemoryStore').InMemoryStore} store */
  constructor(store) {
    super(store, 'students');
  }
}

module.exports = AdmissionRepository;
