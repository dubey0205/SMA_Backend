'use strict';

/**
 * Attendance configuration — POLICY IS DATA, NEVER CODE (D-010).
 *
 * The business rules are explicit that every time/threshold value is
 * School-configurable: the At-Risk threshold (BR-7, 0–100), the submission
 * deadline / cut-off (BR-8), the lock/close period (BR-9), the correction window,
 * and whether repeated Late marks convert to an Absence (BR-5). None of these is
 * hardcoded in a service — they are resolved per tenant here.
 *
 * The values below are demo-tenant configuration, not platform policy.
 */

const { DEMO_SCHOOL_ID } = require('../../shared/constants');

/**
 * @typedef {Object} AttendanceConfig
 * @property {number} atRiskThresholdPercent   - BR-7; below this a student is At-Risk
 * @property {number} minSessionsForRisk        - guard against tiny denominators (policy default)
 * @property {string} submissionDeadline         - BR-8 cut-off, "HH:MM" local
 * @property {Array<{ key: string, label: string }>} sessions - session structure per day
 * @property {Object} attention                  - display thresholds for the dashboard
 */

/** Demo-tenant attendance policy (seeded, replaceable per School). */
const DEMO_ATTENDANCE_CONFIG = Object.freeze({
  // BR-7 / Validation: a School-configured percentage between 0 and 100. Every
  // doc example uses 75%, so that is the demo default.
  atRiskThresholdPercent: 75,

  // Sensible default (docs are silent — see DOMAIN-COVERAGE-REPORT BR-Risk 6):
  // don't flag At-Risk until there is enough history for the percentage to mean
  // something. Policy-as-data, overridable per School.
  minSessionsForRisk: 5,

  // Founder decision (2026-07-30): raise a soft "watch" signal — never an
  // automatic action — when a student has this many consecutive unexplained
  // absences. The platform proposes; a human decides (Student Intervention).
  consecutiveAbsenceWatch: 3,

  // BR-8 — attendance must be submitted the same Working Day by this cut-off.
  submissionDeadline: '10:00',

  // Session structure for the day (the demo School takes one morning roll-call).
  sessions: [{ key: 'morning', label: 'Morning roll-call' }],

  // Presentation thresholds for the Principal's attention surface only.
  attention: {
    recentActivityLimit: 15,
  },
});

/**
 * AttendanceConfigProvider — resolves attendance policy for a tenant. Kept behind
 * a tiny provider so a School-settings store can replace it later without
 * touching any service.
 */
class AttendanceConfigProvider {
  constructor(configBySchool = { [DEMO_SCHOOL_ID]: DEMO_ATTENDANCE_CONFIG }) {
    this._configBySchool = configBySchool;
  }

  /**
   * @param {import('../../shared/context/RequestContext').RequestContext} ctx
   * @returns {AttendanceConfig|null} null when the School has no attendance policy
   */
  forTenant(ctx) {
    return this._configBySchool[ctx.schoolId] || null;
  }
}

module.exports = { AttendanceConfigProvider, DEMO_ATTENDANCE_CONFIG };
