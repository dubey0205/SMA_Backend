'use strict';

/**
 * Attendance domain objects (Workflow 2 — Daily Attendance).
 *
 * Modelled straight from the LOCKED contract (docs/workflow-contracts/attendance.md,
 * docs/business-rules/attendance.md, docs/domain/attendance.md):
 *
 *  - **AttendanceSession** — one Section's register for one occasion on one
 *    Working Day. Carries the roster and each student's mark. This is the
 *    workflow *subject* (a run drives it Open → Submitted).
 *  - **AttendanceRecord** — one per student per Session (embedded in the Session's
 *    `marks`), exactly one status (BR-2), never deleted (BR-11).
 *  - **AtRiskFlag** — raised, not a mark, when a student's Attendance Percentage
 *    falls below the School threshold (BR-7). Stores the threshold in force at the
 *    time (audit requirement).
 *  - **Section** / roster **Student** are reference data seeded per School.
 *
 * There is deliberately NO first-class "Attendance Timeline" entity: FD-008's
 * Timeline is admission-only. The attendance narrative is carried by domain
 * events + the audit trail + the notifications (per the locked contract).
 *
 * @typedef {import('../../domain/entities/BaseEntity').BaseEntity} BaseEntity
 */

/** The four allowed marks — exactly these, everywhere (BR-2, glossary). */
const AttendanceStatus = Object.freeze({
  PRESENT: 'present',
  ABSENT: 'absent',
  LATE: 'late',
  EXCUSED: 'excused',
});

/** Marks that count positively toward Attendance Percentage (BR-6). */
const POSITIVE_STATUSES = Object.freeze([AttendanceStatus.PRESENT, AttendanceStatus.EXCUSED]);

/** Workflow states of an Attendance Session (mirrors the workflow definition). */
const SessionState = Object.freeze({
  OPEN: 'OPEN',        // roster loaded, marking in progress
  SUBMITTED: 'SUBMITTED', // submitted by the Teacher; locked for routine editing
});

/**
 * @typedef {BaseEntity & {
 *   sectionId: string, grade: string, section: string,
 *   date: string, sessionKey: string, sessionLabel: string,
 *   state: string,
 *   marks: Array<{ studentId: string, studentName: string, rollNo: number,
 *                  status: string|null, note?: string, leaveId?: string|null,
 *                  markedBy?: string|null, markedAt?: string|null }>,
 *   submittedBy?: string|null, submittedAt?: string|null
 * }} AttendanceSession
 *
 * @typedef {BaseEntity & {
 *   studentId: string, studentName: string,
 *   flagType: 'attendance_at_risk',
 *   percentageAtBreach: number, thresholdInForce: number,
 *   raisedOn: string, status: 'open'|'resolved'
 * }} AtRiskFlag
 */

module.exports = { AttendanceStatus, POSITIVE_STATUSES, SessionState };
