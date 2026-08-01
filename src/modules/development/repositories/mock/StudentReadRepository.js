'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');

/**
 * Reads the shared `students` roster (written by admission + seeded by attendance).
 * Reuse of the store, not a duplicate students module.
 */
class StudentReadRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'students');
  }

  async listAll(ctx) {
    return this._scoped(ctx);
  }
}

module.exports = StudentReadRepository;
