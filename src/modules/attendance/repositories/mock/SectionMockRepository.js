'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');

/**
 * SectionMockRepository — the Sections a School teaches (Grade + Section, with an
 * assigned class teacher). Reference data seeded per School.
 */
class SectionMockRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'sections');
  }

  async listAll(ctx) {
    return this._scoped(ctx);
  }

  /** Sections whose assigned class teacher is this user (BR-3). */
  async listForTeacher(ctx, userId) {
    return this._scoped(ctx).filter((s) => s.teacherUserId === userId);
  }
}

module.exports = SectionMockRepository;
