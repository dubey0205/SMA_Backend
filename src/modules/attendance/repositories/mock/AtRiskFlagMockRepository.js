'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');

/**
 * AtRiskFlagMockRepository — At-Risk (Attendance) flags (BR-7). A flag is raised,
 * never a mark; it stores the threshold in force at the time (audit requirement)
 * and is retained.
 */
class AtRiskFlagMockRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'attendance_at_risk_flags');
  }

  /** An open flag already standing for this student, if any (avoids duplicates). */
  async openForStudent(ctx, studentId) {
    return (
      this._scoped(ctx).find((f) => f.studentId === studentId && f.status === 'open') || null
    );
  }

  async listOpen(ctx) {
    return this._scoped(ctx).filter((f) => f.status === 'open');
  }
}

module.exports = AtRiskFlagMockRepository;
