'use strict';

/**
 * Canonical catalogue of domain event names.
 *
 * These are the seams the workflow-engine and notification dispatcher listen
 * on. Publishers reference the constants (never string literals) so renames are
 * safe and the catalogue is discoverable.
 */
const EVENTS = Object.freeze({
  STUDENT_ADMITTED: 'StudentAdmitted',
  ATTENDANCE_SUBMITTED: 'AttendanceSubmitted',
  FEE_PAID: 'FeePaid',
  TEACHER_ASSIGNED: 'TeacherAssigned',
  NOTIFICATION_CREATED: 'NotificationCreated',
});

/**
 * Lightweight payload docs (kept as JSDoc so the catalogue is self-describing).
 * @typedef {Object} StudentAdmittedPayload
 * @property {string} studentId
 * @property {string} admissionId
 * @property {string} grade
 *
 * @typedef {Object} FeePaidPayload
 * @property {string} feeId
 * @property {string} studentId
 * @property {number} amount
 */

module.exports = { EVENTS };
