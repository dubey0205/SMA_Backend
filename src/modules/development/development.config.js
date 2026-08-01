'use strict';

/**
 * Student Development configuration — POLICY IS DATA (D-010, FD-004).
 *
 * The Intervention MENU and the recommendation rules are School-configurable: the
 * docs are explicit that "the School's menu of available Interventions" and its
 * At-Risk thresholds/support categories are data, never code. The recommendation
 * map is how the platform *proposes* (it never decides): a dimension of concern
 * suggests suitable interventions for a human to choose from.
 */

const { DEMO_SCHOOL_ID } = require('../../shared/constants');
const { InterventionType, SupportDimension } = require('./entities');

const DEMO_DEVELOPMENT_CONFIG = Object.freeze({
  // The School's Intervention menu (chosen by a human, never auto-applied).
  interventionMenu: [
    { type: InterventionType.PARENT_DISCUSSION, label: 'Parent discussion' },
    { type: InterventionType.EXTRA_CLASS, label: 'Extra class (remedial)' },
    { type: InterventionType.PRACTICE_WORK, label: 'Practice work' },
    { type: InterventionType.PEER_MENTORING, label: 'Peer mentoring' },
    { type: InterventionType.COUNSELLOR_DISCUSSION, label: 'Counsellor discussion' },
    { type: InterventionType.TEACHER_OBSERVATION, label: 'Teacher observation' },
    { type: InterventionType.ATTENDANCE_WATCH, label: 'Attendance watch' },
  ],

  // Platform PROPOSES these per dimension; the teacher chooses. Never applied automatically.
  recommendations: {
    [SupportDimension.ATTENDANCE]: [InterventionType.PARENT_DISCUSSION, InterventionType.ATTENDANCE_WATCH, InterventionType.COUNSELLOR_DISCUSSION],
    [SupportDimension.ACADEMIC]: [InterventionType.EXTRA_CLASS, InterventionType.PRACTICE_WORK, InterventionType.PEER_MENTORING],
    [SupportDimension.PARTICIPATION]: [InterventionType.TEACHER_OBSERVATION, InterventionType.PEER_MENTORING],
    [SupportDimension.BEHAVIOUR]: [InterventionType.COUNSELLOR_DISCUSSION, InterventionType.PARENT_DISCUSSION],
    [SupportDimension.WELFARE]: [InterventionType.COUNSELLOR_DISCUSSION, InterventionType.PARENT_DISCUSSION],
    [SupportDimension.FEES]: [InterventionType.PARENT_DISCUSSION],
  },

  // Founder-decision territory (docs are silent) — sensible defaults, all data.
  defaultReviewDays: 14,       // every plan gets a review date (BR-3); interval is config
  reviewOverdueAfterDays: 3,   // a plan past its review with no update escalates to the Principal

  attention: { recentActivityLimit: 15 },
});

class DevelopmentConfigProvider {
  constructor(configBySchool = { [DEMO_SCHOOL_ID]: DEMO_DEVELOPMENT_CONFIG }) {
    this._configBySchool = configBySchool;
  }

  forTenant(ctx) {
    return this._configBySchool[ctx.schoolId] || null;
  }

  /** The interventions the platform proposes for a dimension (human then chooses). */
  recommendationsFor(ctx, dimension) {
    const config = this.forTenant(ctx);
    return (config && config.recommendations[dimension]) || [];
  }
}

module.exports = { DevelopmentConfigProvider, DEMO_DEVELOPMENT_CONFIG };
