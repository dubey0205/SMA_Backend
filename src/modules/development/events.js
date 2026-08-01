'use strict';

/**
 * Student Development events, notification templates, audit actions.
 *
 * Event names follow the LOCKED student-intervention catalogue where it exists
 * (Intervention Proposed/Approved/Reviewed/Closed, At-Risk Flag Dismissed) and
 * add the two the docs are missing — ObservationRecorded and ImprovementRecorded
 * — so the growth story (not just the deficit) is captured. D-005: emit events /
 * raise notifications; never message inline.
 */

const DEV_EVENTS = Object.freeze({
  CASE_OPENED: 'StudentSupportCaseOpened',
  OBSERVATION_RECORDED: 'ObservationRecorded',
  INTERVENTION_PROPOSED: 'InterventionProposed',
  INTERVENTION_APPROVED: 'InterventionApproved',
  INTERVENTION_REJECTED: 'InterventionRejected',
  INTERVENTION_REVIEWED: 'InterventionReviewed',
  IMPROVEMENT_RECORDED: 'ImprovementRecorded',
  RECOGNITION_GIVEN: 'RecognitionGiven',
  CASE_CLOSED: 'SupportCaseClosed',
});

/** Warm, growth-framed notification templates. */
const DEV_NOTIFICATIONS = Object.freeze({
  FLAG_TO_TEACHER: 'development.flag',           // to class Teacher — a student could use support
  PLAN_AWAITING_APPROVAL: 'development.approval', // to Principal — a plan awaits your approval
  GUARDIAN_ENGAGEMENT: 'development.guardian',    // to Guardian — we'd like to work with you
  REVIEW_DUE: 'development.review',               // to plan owner — this plan is due for review
  NO_IMPROVEMENT: 'development.escalation',       // to Principal — a plan showed no improvement
  RECOGNITION: 'development.recognition',         // to Guardian + Student — celebrate the growth
});

const DEV_AUDIT = Object.freeze({
  CASE_OPENED: 'development.case.opened',
  OBSERVATION_RECORDED: 'development.observation.recorded',
  PLAN_PROPOSED: 'development.plan.proposed',
  PLAN_APPROVED: 'development.plan.approved',
  PLAN_REJECTED: 'development.plan.rejected',
  REVIEWED: 'development.reviewed',
  RECOGNISED: 'development.recognised',
  CASE_CLOSED: 'development.case.closed',
});

module.exports = { DEV_EVENTS, DEV_NOTIFICATIONS, DEV_AUDIT };
