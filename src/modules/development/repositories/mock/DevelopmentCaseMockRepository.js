'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');

/** Development / support cases (the intervention spine). Tenant-scoped. */
class DevelopmentCaseMockRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'development_cases');
  }

  async listAll(ctx) {
    return this._scoped(ctx);
  }

  async listByStudent(ctx, studentId) {
    return this._scoped(ctx).filter((c) => c.studentId === studentId);
  }

  /** An open case (anything not yet CLOSED) for a student, if any. */
  async findOpenByStudent(ctx, studentId) {
    return this._scoped(ctx).find((c) => c.studentId === studentId && c.state !== 'CLOSED') || null;
  }
}

module.exports = DevelopmentCaseMockRepository;
