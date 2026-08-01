'use strict';

/**
 * Attendance domain events, notification template keys, and audit actions.
 *
 * Locked rules (D-005): code emits past-tense **events** and requests
 * **notifications**; it never sends a message inline. Event names mirror the
 * "Events Generated" list in docs/workflow-contracts/attendance.md.
 */

/** The approved attendance event catalogue. */
const ATTENDANCE_EVENTS = Object.freeze({
  SESSION_OPENED: 'AttendanceSessionOpened',
  ATTENDANCE_SUBMITTED: 'AttendanceSubmitted',
  STUDENT_MARKED_ABSENT: 'StudentMarkedAbsent',
  ABSENCE_EXCUSED: 'AbsenceExcused',
  AT_RISK_FLAG_RAISED: 'AtRiskFlagRaised',
});

/** Notification template keys (channel/delivery choice is NOT made here). */
const ATTENDANCE_NOTIFICATIONS = Object.freeze({
  ABSENCE: 'attendance.absence',              // to Guardian — your child was marked absent
  AT_RISK: 'attendance.at_risk',              // to Guardian + Principal — below threshold
  SESSION_OUTSTANDING: 'attendance.outstanding', // to Teacher/Principal — not submitted by cut-off
});

/** Audit action names (audit is separate from any narrative). */
const ATTENDANCE_AUDIT = Object.freeze({
  SESSION_OPENED: 'attendance.session.opened',
  ATTENDANCE_SUBMITTED: 'attendance.session.submitted',
  AT_RISK_RAISED: 'attendance.at_risk.raised',
});

module.exports = { ATTENDANCE_EVENTS, ATTENDANCE_NOTIFICATIONS, ATTENDANCE_AUDIT };
