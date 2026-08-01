'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');

/**
 * Per-student Growth Timeline — the narrative of a student's development journey.
 * Modelled on the FD-008 Admission Timeline pattern (family/staff-facing story,
 * distinct from the audit trail). One per student, created lazily.
 */
class GrowthTimelineMockRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'development_timelines');
  }

  async findByStudent(ctx, studentId) {
    return this._scoped(ctx).find((t) => t.studentId === studentId) || null;
  }
}

module.exports = GrowthTimelineMockRepository;
