'use strict';

const BaseMockRepository = require('../../repositories/mock/BaseMockRepository');

/**
 * AcademicYearRepository (mock). Academic Years belong to a School; tenant-scoped.
 * @extends {BaseMockRepository<import('../entities').AcademicYearEntity>}
 */
class AcademicYearRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'academic_years');
  }
}

module.exports = AcademicYearRepository;
