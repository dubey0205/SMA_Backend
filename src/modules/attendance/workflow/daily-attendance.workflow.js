'use strict';

const AppError = require('../../../shared/http/AppError');
const { SessionState } = require('../entities');
const { ATTENDANCE_EVENTS, ATTENDANCE_NOTIFICATIONS, ATTENDANCE_AUDIT } = require('../events');

/**
 * Daily Attendance — the workflow definition (Workflow 2).
 *
 * Declares the Attendance Session as a state machine the engine enforces:
 *
 *   OPEN (roster loaded, approved leave pre-marked Excused)
 *     → MARK_ATTENDANCE (repeatable, stays OPEN)
 *     → SUBMIT_SESSION → SUBMITTED (locked for routine editing)
 *
 * Locked rules embodied here (docs/…/attendance.md, business-rules/attendance.md):
 *  - **BR-2** exactly one status per student; **submission is blocked** until the
 *    whole roster is marked (enforced in AttendanceService.submit).
 *  - **BR-4** approved Leave ⇒ Excused, pre-filled at open.
 *  - **BR-6/BR-7** Attendance % (Present or Excused / expected) and the At-Risk
 *    flag below the School threshold are computed on submit.
 *  - **D-005** absence + At-Risk alerts are raised as Notifications and past-tense
 *    Events — never sent inline.
 *
 * Actions hold NO business rules of their own: they call the service, then report
 * what changed, which events to publish, and what to notify / audit.
 */

function requireConfig(services, ctx) {
  const config = services.config.forTenant(ctx);
  if (!config) throw new AppError('This school has no attendance configuration', 409, 'ATTENDANCE_NOT_CONFIGURED');
  return config;
}

/** Absence notifications address the student's Guardian (via the Parent role). */
const guardianRecipient = (studentId) => `guardian:${studentId}`;

const dailyAttendanceWorkflow = {
  id: 'daily-attendance',
  version: 1,
  terminalStates: [SessionState.SUBMITTED],

  transitions: {
    // ── Open the register ─────────────────────────────────────────────────────
    NONE: {
      OPEN_SESSION: {
        to: SessionState.OPEN,
        async action({ ctx, payload, services }) {
          const config = requireConfig(services, ctx);
          const session = await services.attendanceService.openSession(ctx, payload, config);

          services.audit.record(ctx, {
            action: ATTENDANCE_AUDIT.SESSION_OPENED,
            entity: 'AttendanceSession', entityId: session.id,
            after: { sectionId: session.sectionId, date: session.date, sessionKey: session.sessionKey },
          });

          return {
            subjectId: session.id,
            data: { sectionId: session.sectionId, date: session.date, sessionKey: session.sessionKey },
            events: [{ name: ATTENDANCE_EVENTS.SESSION_OPENED, payload: { sessionId: session.id, sectionId: session.sectionId, date: session.date } }],
            result: { sessionId: session.id, grade: session.grade, section: session.section, roster: session.marks },
          };
        },
      },
    },

    // ── Mark (repeatable while open) ──────────────────────────────────────────
    [SessionState.OPEN]: {
      MARK_ATTENDANCE: {
        to: SessionState.OPEN,
        async action({ ctx, run, payload, services }) {
          const session = await services.attendanceService.recordMarks(ctx, run.subjectId, payload.marks || []);
          const markedCount = session.marks.filter((m) => m.status).length;
          return { result: { sessionId: session.id, markedCount, total: session.marks.length } };
        },
      },

      // ── Submit → lock, then count and watch ─────────────────────────────────
      SUBMIT_SESSION: {
        to: SessionState.SUBMITTED,
        async action({ ctx, run, services }) {
          const config = requireConfig(services, ctx);
          const { session, absentees, newlyAtRisk } = await services.attendanceService.submit(ctx, run.subjectId, config);

          const events = [
            { name: ATTENDANCE_EVENTS.ATTENDANCE_SUBMITTED, payload: { sessionId: session.id, sectionId: session.sectionId, date: session.date, submittedBy: session.submittedBy } },
          ];

          services.audit.record(ctx, {
            action: ATTENDANCE_AUDIT.ATTENDANCE_SUBMITTED,
            entity: 'AttendanceSession', entityId: session.id,
            after: { submittedBy: session.submittedBy, submittedAt: session.submittedAt },
          });

          // Absence → notify each Guardian (BR-Notif).
          for (const a of absentees) {
            events.push({ name: ATTENDANCE_EVENTS.STUDENT_MARKED_ABSENT, payload: { sessionId: session.id, studentId: a.studentId } });
            // eslint-disable-next-line no-await-in-loop
            await services.notifications.notify(ctx, {
              recipientId: guardianRecipient(a.studentId),
              templateKey: ATTENDANCE_NOTIFICATIONS.ABSENCE,
              data: { studentName: a.studentName, date: session.date, grade: session.grade, section: session.section },
            });
          }

          // At-Risk → notify Guardian + Principal, audit the threshold in force (BR-7).
          for (const flag of newlyAtRisk) {
            events.push({ name: ATTENDANCE_EVENTS.AT_RISK_FLAG_RAISED, payload: { studentId: flag.studentId, percentageAtBreach: flag.percentageAtBreach, thresholdInForce: flag.thresholdInForce } });
            services.audit.record(ctx, {
              action: ATTENDANCE_AUDIT.AT_RISK_RAISED,
              entity: 'AtRiskFlag', entityId: flag.id,
              after: { studentId: flag.studentId, percentageAtBreach: flag.percentageAtBreach, thresholdInForce: flag.thresholdInForce },
            });
            // eslint-disable-next-line no-await-in-loop
            await services.notifications.notify(ctx, {
              recipientId: guardianRecipient(flag.studentId),
              templateKey: ATTENDANCE_NOTIFICATIONS.AT_RISK,
              data: { studentName: flag.studentName, percent: flag.percentageAtBreach, threshold: flag.thresholdInForce },
            });
            // eslint-disable-next-line no-await-in-loop
            await services.notifications.notify(ctx, {
              recipientId: 'role:principal',
              templateKey: ATTENDANCE_NOTIFICATIONS.AT_RISK,
              data: { studentName: flag.studentName, percent: flag.percentageAtBreach, threshold: flag.thresholdInForce },
            });
          }

          const tally = session.marks.reduce((acc, m) => ((acc[m.status] = (acc[m.status] || 0) + 1), acc), {});
          return {
            data: { submittedAt: session.submittedAt },
            events,
            result: {
              sessionId: session.id,
              tally,
              absent: absentees.length,
              newlyAtRisk: newlyAtRisk.map((f) => ({ studentName: f.studentName, percent: f.percentageAtBreach })),
            },
          };
        },
      },
    },
  },
};

module.exports = { dailyAttendanceWorkflow };
