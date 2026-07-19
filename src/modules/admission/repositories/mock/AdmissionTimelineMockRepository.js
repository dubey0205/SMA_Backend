'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');

/**
 * AdmissionTimeline mock repository — data access only.
 * Implements IAdmissionTimelineRepository.
 *
 * FD-008: one Timeline per admission, created automatically. The Timeline is a
 * family/staff-facing narrative and is deliberately separate from the Audit trail.
 */
class AdmissionTimelineMockRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'admission_timelines');
  }

  async findByAdmission(ctx, admissionId) {
    return this._scoped(ctx).find((t) => t.admissionId === admissionId) || null;
  }
}

module.exports = AdmissionTimelineMockRepository;
