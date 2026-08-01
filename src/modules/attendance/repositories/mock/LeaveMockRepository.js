'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');

/**
 * LeaveMockRepository — approved Leaves. A Leave in force on a Working Day means
 * the student's mark is pre-filled **Excused** (BR-4), not Absent.
 *
 * (Recording/approving Leave is a future capability; here we read approved
 * Leaves so attendance honours them.)
 */
class LeaveMockRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'leaves');
  }

  /** An approved Leave covering this student on this date, if any. */
  async approvedFor(ctx, studentId, date) {
    return (
      this._scoped(ctx).find(
        (l) =>
          l.studentId === studentId &&
          l.status === 'approved' &&
          l.fromDate <= date &&
          l.toDate >= date,
      ) || null
    );
  }
}

module.exports = LeaveMockRepository;
