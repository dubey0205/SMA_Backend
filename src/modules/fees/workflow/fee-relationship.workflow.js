'use strict';

const AppError = require('../../../shared/http/AppError');
const { RelationshipState, SettleReason } = require('../entities');
const { FEE_EVENTS, FEE_NOTIFICATIONS, FEE_AUDIT } = require('../events');

/**
 * Fee Relationship — the workflow definition (Workflow 3).
 *
 * The states are communication postures, not payment statuses. Each command is a
 * deliberate, friction-reducing decision a human takes:
 *
 *   AWAITING → (SEND_REMINDER) → REMINDER → (START_FOLLOW_UP) → FOLLOW_UP
 *            → (PROPOSE_CONCESSION / ESCALATE) → ESCALATED
 *            → (APPROVE_CONCESSION) → CONCESSION      [Principal only — BR-8]
 *            → (DECLINE_CONCESSION) → FOLLOW_UP
 *   any active → (RECORD_PAYMENT) stays; (COMPLETE) → SETTLED
 *
 * Locked rules embodied: a concession is only ever APPLIED by the Principal
 * (the Accountant PROPOSE_CONCESSION merely puts it on the Principal's queue —
 * BR-8); every message is a raised notification (D-005); nothing is deleted.
 */

function requireConfig(services, ctx) {
  const config = services.config.forTenant(ctx);
  if (!config) throw new AppError('This school has no fee configuration', 409, 'FEE_NOT_CONFIGURED');
  return config;
}

const S = RelationshipState;

// ── Shared actions ───────────────────────────────────────────────────────────

async function sendReminderAction({ ctx, run, services }) {
  const rel = await services.feeService.applyReminder(ctx, run.subjectId);
  await services.feeService.setState(ctx, rel.id, S.REMINDER);
  services.audit.record(ctx, { action: FEE_AUDIT.REMINDER_SENT, entity: 'FeeRelationship', entityId: rel.id, after: { reminderCount: rel.reminderCount } });
  await services.notifications.notify(ctx, {
    recipientId: rel.guardianUserId, templateKey: FEE_NOTIFICATIONS.REMINDER,
    data: { studentName: rel.studentName, term: rel.term, outstanding: services.feeService.outstanding(rel), dueDate: rel.dueDate },
  });
  return { events: [{ name: FEE_EVENTS.REMINDER_SENT, payload: { relationshipId: rel.id, reminderCount: rel.reminderCount } }], result: { state: S.REMINDER } };
}

async function startFollowUpAction({ ctx, run, services }) {
  const rel = await services.feeService.applyFollowUp(ctx, run.subjectId);
  await services.feeService.setState(ctx, rel.id, S.FOLLOW_UP);
  services.audit.record(ctx, { action: FEE_AUDIT.FOLLOW_UP_STARTED, entity: 'FeeRelationship', entityId: rel.id });
  await services.notifications.notify(ctx, {
    recipientId: rel.guardianUserId, templateKey: FEE_NOTIFICATIONS.FOLLOW_UP,
    data: { studentName: rel.studentName, term: rel.term },
  });
  return { events: [{ name: FEE_EVENTS.FOLLOW_UP_STARTED, payload: { relationshipId: rel.id } }], result: { state: S.FOLLOW_UP } };
}

async function proposeConcessionAction({ ctx, run, payload, services }) {
  const rel = await services.feeService.applyProposal(ctx, run.subjectId, payload);
  await services.feeService.setState(ctx, rel.id, S.ESCALATED);
  services.audit.record(ctx, { action: FEE_AUDIT.CONCESSION_PROPOSED, entity: 'FeeRelationship', entityId: rel.id, after: rel.proposedConcession });
  await services.notifications.notify(ctx, {
    recipientId: 'role:principal', templateKey: FEE_NOTIFICATIONS.CONCESSION_PROPOSAL,
    data: { studentName: rel.studentName, type: payload.type, value: payload.value, note: payload.note },
  });
  return { events: [{ name: FEE_EVENTS.CONCESSION_PROPOSED, payload: { relationshipId: rel.id, type: payload.type } }], result: { state: S.ESCALATED } };
}

async function escalateAction({ ctx, run, payload, services }) {
  const rel = await services.feeService.applyEscalation(ctx, run.subjectId, payload);
  await services.feeService.setState(ctx, rel.id, S.ESCALATED);
  services.audit.record(ctx, { action: FEE_AUDIT.ESCALATED, entity: 'FeeRelationship', entityId: rel.id, after: { note: payload.note } });
  await services.notifications.notify(ctx, {
    recipientId: 'role:principal', templateKey: FEE_NOTIFICATIONS.ESCALATION,
    data: { studentName: rel.studentName, outstanding: services.feeService.outstanding(rel), note: payload.note },
  });
  return { events: [{ name: FEE_EVENTS.RELATIONSHIP_ESCALATED, payload: { relationshipId: rel.id } }], result: { state: S.ESCALATED } };
}

async function approveConcessionAction({ ctx, run, payload, services }) {
  const rel = await services.feeService.applyApproval(ctx, run.subjectId, payload);
  await services.feeService.setState(ctx, rel.id, S.CONCESSION);
  services.audit.record(ctx, { action: FEE_AUDIT.CONCESSION_APPROVED, entity: 'FeeRelationship', entityId: rel.id, after: rel.concession });
  await services.notifications.notify(ctx, {
    recipientId: rel.guardianUserId, templateKey: FEE_NOTIFICATIONS.CONCESSION_CONFIRMED,
    data: { studentName: rel.studentName, type: rel.concession.type, outstanding: services.feeService.outstanding(rel) },
  });
  return { events: [{ name: FEE_EVENTS.CONCESSION_APPROVED, payload: { relationshipId: rel.id, type: rel.concession.type } }], result: { state: S.CONCESSION, outstanding: services.feeService.outstanding(rel) } };
}

async function declineConcessionAction({ ctx, run, services }) {
  const rel = await services.feeService.applyDecline(ctx, run.subjectId);
  await services.feeService.setState(ctx, rel.id, S.FOLLOW_UP);
  services.audit.record(ctx, { action: FEE_AUDIT.CONCESSION_DECLINED, entity: 'FeeRelationship', entityId: rel.id });
  return { events: [{ name: FEE_EVENTS.CONCESSION_DECLINED, payload: { relationshipId: rel.id } }], result: { state: S.FOLLOW_UP } };
}

/** RECORD_PAYMENT is a self-loop: it changes the balance, not the posture. */
const recordPaymentTransition = (state) => ({
  to: state,
  async action({ ctx, run, payload, services }) {
    const rel = await services.feeService.applyPayment(ctx, run.subjectId, payload);
    const outstanding = services.feeService.outstanding(rel);
    services.audit.record(ctx, { action: FEE_AUDIT.PAYMENT_RECORDED, entity: 'FeeRelationship', entityId: rel.id, after: { amount: payload.amount, outstanding } });
    await services.notifications.notify(ctx, {
      recipientId: rel.guardianUserId, templateKey: FEE_NOTIFICATIONS.RECEIPT,
      data: { studentName: rel.studentName, amount: payload.amount, outstanding, receiptNo: rel.payments[rel.payments.length - 1].receiptNo },
    });
    return { events: [{ name: FEE_EVENTS.PAYMENT_RECORDED, payload: { relationshipId: rel.id, amount: Number(payload.amount), outstanding } }], result: { outstanding, state } };
  },
});

async function completeAction({ ctx, run, payload, services }) {
  const rel = await services.feeService.applySettlement(ctx, run.subjectId, payload.reason || SettleReason.PAID_IN_FULL);
  services.audit.record(ctx, { action: FEE_AUDIT.SETTLED, entity: 'FeeRelationship', entityId: rel.id, after: { reason: rel.settleReason } });
  await services.notifications.notify(ctx, {
    recipientId: rel.guardianUserId, templateKey: FEE_NOTIFICATIONS.SETTLED,
    data: { studentName: rel.studentName, term: rel.term, reason: rel.settleReason },
  });
  return { events: [{ name: FEE_EVENTS.FEE_RELATIONSHIP_SETTLED, payload: { relationshipId: rel.id, reason: rel.settleReason } }], result: { state: S.SETTLED } };
}

const completeTransition = { to: S.SETTLED, action: completeAction };

const feeRelationshipWorkflow = {
  id: 'fee-relationship',
  version: 1,
  terminalStates: [S.SETTLED],

  transitions: {
    NONE: {
      RAISE_FEES: {
        to: S.AWAITING,
        async action({ ctx, payload, services }) {
          const config = requireConfig(services, ctx);
          const rel = await services.feeService.raise(ctx, payload, config);
          services.audit.record(ctx, { action: FEE_AUDIT.FEES_RAISED, entity: 'FeeRelationship', entityId: rel.id, after: { term: rel.term, amount: rel.feeAmount } });
          await services.notifications.notify(ctx, {
            recipientId: rel.guardianUserId, templateKey: FEE_NOTIFICATIONS.FEES_RAISED,
            data: { studentName: rel.studentName, term: rel.term, amount: rel.feeAmount, dueDate: rel.dueDate },
          });
          return {
            subjectId: rel.id,
            data: { studentId: rel.studentId, term: rel.term },
            events: [{ name: FEE_EVENTS.FEES_RAISED, payload: { relationshipId: rel.id, amount: rel.feeAmount } }],
            result: { relationshipId: rel.id, outstanding: services.feeService.outstanding(rel) },
          };
        },
      },
    },

    [S.AWAITING]: {
      SEND_REMINDER: { to: S.REMINDER, action: sendReminderAction },
      START_FOLLOW_UP: { to: S.FOLLOW_UP, action: startFollowUpAction },
      PROPOSE_CONCESSION: { to: S.ESCALATED, action: proposeConcessionAction },
      RECORD_PAYMENT: recordPaymentTransition(S.AWAITING),
      COMPLETE: completeTransition,
    },

    [S.REMINDER]: {
      SEND_REMINDER: { to: S.REMINDER, action: sendReminderAction },
      START_FOLLOW_UP: { to: S.FOLLOW_UP, action: startFollowUpAction },
      PROPOSE_CONCESSION: { to: S.ESCALATED, action: proposeConcessionAction },
      ESCALATE: { to: S.ESCALATED, action: escalateAction },
      RECORD_PAYMENT: recordPaymentTransition(S.REMINDER),
      COMPLETE: completeTransition,
    },

    [S.FOLLOW_UP]: {
      PROPOSE_CONCESSION: { to: S.ESCALATED, action: proposeConcessionAction },
      ESCALATE: { to: S.ESCALATED, action: escalateAction },
      RECORD_PAYMENT: recordPaymentTransition(S.FOLLOW_UP),
      COMPLETE: completeTransition,
    },

    [S.ESCALATED]: {
      APPROVE_CONCESSION: { to: S.CONCESSION, action: approveConcessionAction },
      DECLINE_CONCESSION: { to: S.FOLLOW_UP, action: declineConcessionAction },
      RECORD_PAYMENT: recordPaymentTransition(S.ESCALATED),
      COMPLETE: completeTransition,
    },

    [S.CONCESSION]: {
      RECORD_PAYMENT: recordPaymentTransition(S.CONCESSION),
      ESCALATE: { to: S.ESCALATED, action: escalateAction },
      COMPLETE: completeTransition,
    },
  },
};

module.exports = { feeRelationshipWorkflow };
