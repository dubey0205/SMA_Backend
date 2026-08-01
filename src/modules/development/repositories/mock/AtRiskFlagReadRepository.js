'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');

/**
 * Reads (and marks actioned) the shared `attendance_at_risk_flags` — the exact
 * hand-off the docs specify: Attendance RAISES the At-Risk flag; the Intervention
 * workflow CONSUMES it. Same object, two workflows. Reuse of the store.
 */
class AtRiskFlagReadRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'attendance_at_risk_flags');
  }

  /** Open flags not yet taken into a development case. */
  async listOpen(ctx) {
    return this._scoped(ctx).filter((f) => f.status === 'open');
  }
}

module.exports = AtRiskFlagReadRepository;
