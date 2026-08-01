'use strict';

const AppError = require('../../../shared/http/AppError');
const { CaseState, ReviewOutcome } = require('../entities');
const { DEV_EVENTS, DEV_NOTIFICATIONS, DEV_AUDIT } = require('../events');

/**
 * Student Development — the workflow definition (Workflow 4).
 *
 * The LOCKED intervention spine, growth-framed:
 *   IDENTIFIED → (PROPOSE_PLAN) → PLAN_PROPOSED
 *             → (APPROVE_PLAN) → ACTIVE            [Principal gate — nothing acts before it]
 *             → (RECORD_REVIEW) → REVIEW
 *             → (RECOGNISE_IMPROVEMENT) → IMPROVED → (CLOSE_CASE) → CLOSED
 *   REVIEW → EXTEND_REVIEW → ACTIVE ; REVIEW → ESCALATE → PLAN_PROPOSED
 *
 * The platform only ever surfaces & suggests; every action is a human decision,
 * and the plan becomes real only at the Principal's approval (BR).
 */

function requireConfig(services, ctx) {
  const config = services.config.forTenant(ctx);
  if (!config) throw new AppError('This school has no development configuration', 409, 'DEVELOPMENT_NOT_CONFIGURED');
  return config;
}

const S = CaseState;
const guardianOf = (studentId) => `guardian:${studentId}`;
const studentRecipient = (studentId) => `student:${studentId}`;

// ── Shared actions ───────────────────────────────────────────────────────────

async function proposePlanAction({ ctx, run, payload, services }) {
  const config = requireConfig(services, ctx);
  const c = await services.developmentService.proposePlan(ctx, run.subjectId, payload, config);
  await services.developmentService.setState(ctx, c.id, S.PLAN_PROPOSED);
  services.audit.record(ctx, { action: DEV_AUDIT.PLAN_PROPOSED, entity: 'SupportCase', entityId: c.id, after: c.plan });
  await services.notifications.notify(ctx, {
    recipientId: 'role:principal', templateKey: DEV_NOTIFICATIONS.PLAN_AWAITING_APPROVAL,
    data: { studentName: c.studentName, type: payload.type },
  });
  return { events: [{ name: DEV_EVENTS.INTERVENTION_PROPOSED, payload: { caseId: c.id, type: payload.type } }], result: { state: S.PLAN_PROPOSED } };
}

async function closeAction({ ctx, run, payload, services }) {
  const c = await services.developmentService.close(ctx, run.subjectId, payload);
  services.audit.record(ctx, { action: DEV_AUDIT.CASE_CLOSED, entity: 'SupportCase', entityId: c.id, after: { reason: c.closeReason } });
  return { events: [{ name: DEV_EVENTS.CASE_CLOSED, payload: { caseId: c.id, reason: c.closeReason } }], result: { state: S.CLOSED } };
}
const closeTransition = { to: S.CLOSED, action: closeAction };

const studentDevelopmentWorkflow = {
  id: 'student-development',
  version: 1,
  terminalStates: [S.CLOSED],

  transitions: {
    NONE: {
      OPEN_CASE: {
        to: S.IDENTIFIED,
        async action({ ctx, payload, services }) {
          requireConfig(services, ctx);
          const c = await services.developmentService.open(ctx, payload);
          services.audit.record(ctx, { action: DEV_AUDIT.CASE_OPENED, entity: 'SupportCase', entityId: c.id, after: { dimension: c.dimension } });
          return {
            subjectId: c.id,
            data: { studentId: c.studentId, dimension: c.dimension },
            events: [{ name: DEV_EVENTS.CASE_OPENED, payload: { caseId: c.id, studentId: c.studentId, dimension: c.dimension } }],
            result: {
              caseId: c.id,
              recommendations: services.developmentService.recommendationsFor(ctx, c.dimension),
            },
          };
        },
      },
    },

    [S.IDENTIFIED]: {
      PROPOSE_PLAN: { to: S.PLAN_PROPOSED, action: proposePlanAction },
      CLOSE_CASE: closeTransition,
    },

    [S.PLAN_PROPOSED]: {
      APPROVE_PLAN: {
        to: S.ACTIVE,
        async action({ ctx, run, services }) {
          const c = await services.developmentService.approvePlan(ctx, run.subjectId);
          services.audit.record(ctx, { action: DEV_AUDIT.PLAN_APPROVED, entity: 'SupportCase', entityId: c.id });
          await services.notifications.notify(ctx, { recipientId: guardianOf(c.studentId), templateKey: DEV_NOTIFICATIONS.GUARDIAN_ENGAGEMENT, data: { studentName: c.studentName, type: c.plan.type } });
          await services.notifications.notify(ctx, { recipientId: 'role:teacher', templateKey: DEV_NOTIFICATIONS.REVIEW_DUE, data: { studentName: c.studentName, reviewDate: c.plan.reviewDate } });
          return { events: [{ name: DEV_EVENTS.INTERVENTION_APPROVED, payload: { caseId: c.id } }], result: { state: S.ACTIVE, reviewDate: c.plan.reviewDate } };
        },
      },
      REJECT_PLAN: {
        to: S.IDENTIFIED,
        async action({ ctx, run, payload, services }) {
          const c = await services.developmentService.rejectPlan(ctx, run.subjectId, payload);
          services.audit.record(ctx, { action: DEV_AUDIT.PLAN_REJECTED, entity: 'SupportCase', entityId: c.id, after: { reason: payload.reason } });
          return { events: [{ name: DEV_EVENTS.INTERVENTION_REJECTED, payload: { caseId: c.id } }], result: { state: S.IDENTIFIED } };
        },
      },
    },

    [S.ACTIVE]: {
      ADD_NOTE: {
        to: S.ACTIVE,
        async action({ ctx, run, payload, services }) {
          await services.developmentService.addNote(ctx, run.subjectId, payload);
          return { result: { state: S.ACTIVE } };
        },
      },
      RECORD_REVIEW: {
        to: S.REVIEW,
        async action({ ctx, run, payload, services }) {
          const c = await services.developmentService.recordReview(ctx, run.subjectId, payload);
          services.audit.record(ctx, { action: DEV_AUDIT.REVIEWED, entity: 'SupportCase', entityId: c.id, after: { outcome: payload.outcome } });
          const events = [{ name: DEV_EVENTS.INTERVENTION_REVIEWED, payload: { caseId: c.id, outcome: payload.outcome } }];
          if (payload.outcome === ReviewOutcome.NO_CHANGE) {
            await services.notifications.notify(ctx, { recipientId: 'role:principal', templateKey: DEV_NOTIFICATIONS.NO_IMPROVEMENT, data: { studentName: c.studentName } });
          }
          return { events, result: { state: S.REVIEW } };
        },
      },
      CLOSE_CASE: closeTransition,
    },

    [S.REVIEW]: {
      RECOGNISE_IMPROVEMENT: {
        to: S.IMPROVED,
        async action({ ctx, run, payload, services }) {
          const c = await services.developmentService.recognise(ctx, run.subjectId, payload);
          services.audit.record(ctx, { action: DEV_AUDIT.RECOGNISED, entity: 'SupportCase', entityId: c.id });
          await services.notifications.notify(ctx, { recipientId: guardianOf(c.studentId), templateKey: DEV_NOTIFICATIONS.RECOGNITION, data: { studentName: c.studentName } });
          await services.notifications.notify(ctx, { recipientId: studentRecipient(c.studentId), templateKey: DEV_NOTIFICATIONS.RECOGNITION, data: { studentName: c.studentName } });
          return { events: [{ name: DEV_EVENTS.IMPROVEMENT_RECORDED, payload: { caseId: c.id } }, { name: DEV_EVENTS.RECOGNITION_GIVEN, payload: { caseId: c.id } }], result: { state: S.IMPROVED } };
        },
      },
      EXTEND_REVIEW: {
        to: S.ACTIVE,
        async action({ ctx, run, payload, services }) {
          const config = requireConfig(services, ctx);
          await services.developmentService.extendReview(ctx, run.subjectId, payload, config);
          return { result: { state: S.ACTIVE } };
        },
      },
      ESCALATE: {
        to: S.PLAN_PROPOSED,
        async action({ ctx, run, payload, services }) {
          const c = await services.developmentService.getCase(ctx, run.subjectId);
          await services.notifications.notify(ctx, { recipientId: 'role:principal', templateKey: DEV_NOTIFICATIONS.NO_IMPROVEMENT, data: { studentName: c.studentName, note: payload.note } });
          services.audit.record(ctx, { action: DEV_AUDIT.REVIEWED, entity: 'SupportCase', entityId: c.id, after: { escalated: true } });
          return { events: [{ name: DEV_EVENTS.INTERVENTION_REVIEWED, payload: { caseId: c.id, escalated: true } }], result: { state: S.PLAN_PROPOSED } };
        },
      },
      CLOSE_CASE: closeTransition,
    },

    [S.IMPROVED]: {
      ADD_NOTE: {
        to: S.IMPROVED,
        async action({ ctx, run, payload, services }) {
          await services.developmentService.addNote(ctx, run.subjectId, payload);
          return { result: { state: S.IMPROVED } };
        },
      },
      CLOSE_CASE: closeTransition,
    },
  },
};

module.exports = { studentDevelopmentWorkflow };
