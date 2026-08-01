'use strict';

/**
 * Student Development domain (Workflow 4).
 *
 * Founder direction: this is NOT a marks/report-card module — it is the growth &
 * support capability. It reuses the LOCKED Student-Intervention spine
 * (docs/workflow-contracts/student-intervention.md, business-rules/student-support.md):
 * a support need is surfaced → a plan is PROPOSED → the **Principal approves**
 * (the single human-decides gate; nothing acts on a child before it) → the plan
 * is ACTIVE → reviewed on its review date → closed / extended / escalated. The
 * platform only ever surfaces and suggests; it never decides a child needs help
 * and never auto-acts (BR: "the flag is a prompt, not a verdict").
 *
 * It ADDS the positive half the docs omit — improvement recognition and a
 * per-student growth timeline — re-framed away from deficit/measurement language.
 *
 * @typedef {import('../../domain/entities/BaseEntity').BaseEntity} BaseEntity
 */

/** Development-case states (the intervention spine, growth-framed). */
const CaseState = Object.freeze({
  IDENTIFIED: 'IDENTIFIED',       // a support need surfaced, with evidence
  PLAN_PROPOSED: 'PLAN_PROPOSED', // a teacher proposed a plan → awaiting Principal approval
  ACTIVE: 'ACTIVE',               // approved; the plan is underway
  REVIEW: 'REVIEW',               // at the review date; outcome being recorded
  IMPROVED: 'IMPROVED',           // improvement recorded → ready for recognition (net-new, positive)
  CLOSED: 'CLOSED',               // resolved (recognised / dismissed / withdrawn) — terminal
});

/**
 * Risk / support dimensions the docs name (attendance, academic, fees, welfare),
 * plus participation & behaviour as qualitative signals.
 */
const SupportDimension = Object.freeze({
  ATTENDANCE: 'attendance',
  ACADEMIC: 'academic',
  PARTICIPATION: 'participation',
  BEHAVIOUR: 'behaviour',
  WELFARE: 'welfare',
  FEES: 'fees',
});

/**
 * The School's Intervention menu (policy-as-data, D-010). "Counsellor" is a
 * discussion TYPE here, never a role — FD-001 locks the seven roles.
 */
const InterventionType = Object.freeze({
  PARENT_DISCUSSION: 'parent_discussion',
  EXTRA_CLASS: 'extra_class',
  PRACTICE_WORK: 'practice_work',
  PEER_MENTORING: 'peer_mentoring',
  COUNSELLOR_DISCUSSION: 'counsellor_discussion',
  TEACHER_OBSERVATION: 'teacher_observation',
  ATTENDANCE_WATCH: 'attendance_watch',
});

/** How a review turned out (the platform supplies evidence; a human decides). */
const ReviewOutcome = Object.freeze({
  IMPROVED: 'improved',
  PARTIAL: 'partial',
  NO_CHANGE: 'no_change',
});

/** A teacher observation is qualitative — a note, never a score. */
const Sentiment = Object.freeze({ STRENGTH: 'strength', CONCERN: 'concern', NEUTRAL: 'neutral' });

/**
 * @typedef {BaseEntity & {
 *   studentId: string, studentName: string, grade: string, section: string,
 *   dimension: string, concern: string,
 *   evidence: Array<{ kind: string, detail: string, ref?: string }>,
 *   linkedFlagId: string|null,
 *   state: string,
 *   plan: { type: string, owner: string, steps: string, reviewDate: string, proposedBy: string }|null,
 *   approvedBy: string|null, approvedAt: string|null, rejectionReason: string|null,
 *   reviews: Array<{ at: string, outcome: string, note: string, by: string }>,
 *   recognition: { note: string, at: string, by: string }|null,
 *   openedBy: string, closedAt: string|null, closeReason: string|null
 * }} DevelopmentCase
 *
 * @typedef {BaseEntity & {
 *   studentId: string, category: string, note: string, sentiment: string,
 *   sensitive: boolean, by: string
 * }} Observation
 */

module.exports = { CaseState, SupportDimension, InterventionType, ReviewOutcome, Sentiment };
