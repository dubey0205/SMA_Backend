'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');

/**
 * AttendanceSessionMockRepository — persists Attendance Sessions (one register
 * per Section, per Session, per Working Day). Tenant-scoped like every
 * repository; swappable for Prisma with no service change.
 */
class AttendanceSessionMockRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'attendance_sessions');
  }

  /** The single register for a Section + date + session (domain invariant: at most one). */
  async findBySessionKey(ctx, { sectionId, date, sessionKey }) {
    return (
      this._scoped(ctx).find(
        (s) => s.sectionId === sectionId && s.date === date && s.sessionKey === sessionKey,
      ) || null
    );
  }

  /** Every session held on a given Working Day (for "not submitted today"). */
  async listForDate(ctx, date) {
    return this._scoped(ctx).filter((s) => s.date === date);
  }

  /** Every submitted session (basis for Attendance Percentage, BR-6). */
  async listSubmitted(ctx) {
    return this._scoped(ctx).filter((s) => s.state === 'SUBMITTED');
  }
}

module.exports = AttendanceSessionMockRepository;
