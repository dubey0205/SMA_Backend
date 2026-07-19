'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');

/**
 * Student mock repository — data access only. Implements IStudentRepository.
 *
 * The Student aggregate is created ONLY on successful admission. It is owned by
 * the admission module for now because admission is what creates it; ownership
 * moves to a core Student/Enrollment module when that workflow is built
 * (recorded as technical debt).
 */
class StudentMockRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'students');
  }

  async existsByAdmissionNumber(ctx, admissionNumber) {
    return this._scoped(ctx).some((s) => s.admissionNumber === admissionNumber);
  }

  async countByGrade(ctx, grade) {
    return this._scoped(ctx).filter((s) => s.grade === grade).length;
  }
}

module.exports = StudentMockRepository;
