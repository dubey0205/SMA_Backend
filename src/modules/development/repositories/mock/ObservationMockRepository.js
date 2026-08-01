'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');

/** Teacher observations — qualitative growth notes (never scores). Tenant-scoped. */
class ObservationMockRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'development_observations');
  }

  async listByStudent(ctx, studentId) {
    return this._scoped(ctx)
      .filter((o) => o.studentId === studentId)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
}

module.exports = ObservationMockRepository;
