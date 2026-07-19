'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');

/** Admission mock repository — data access only. Implements IAdmissionRepository. */
class AdmissionMockRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'admissions');
  }

  async findByApplicant(ctx, applicantId) {
    return this._scoped(ctx).filter((a) => a.applicantId === applicantId);
  }
}

module.exports = AdmissionMockRepository;
