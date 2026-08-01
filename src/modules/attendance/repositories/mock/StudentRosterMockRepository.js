'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');

/**
 * StudentRosterMockRepository — reads the `students` collection as a class
 * roster. This is the same collection the admission workflow writes a Student
 * into on completion, so an admitted student naturally becomes attendable.
 */
class StudentRosterMockRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'students');
  }

  /** Actively enrolled students placed in a Section (BR-12). */
  async listBySection(ctx, sectionId) {
    return this._scoped(ctx)
      .filter((s) => s.sectionId === sectionId && (s.enrollmentStatus || 'active') === 'active')
      .sort((a, b) => (a.rollNo || 0) - (b.rollNo || 0));
  }
}

module.exports = StudentRosterMockRepository;
