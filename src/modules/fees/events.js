'use strict';

/**
 * Fee Relationship events, notification templates, and audit actions.
 *
 * D-005: code emits past-tense events and requests notifications; it never sends
 * a message inline. The notifications are deliberately WARM (reminders are
 * gentle, settlement is a thank-you) — the objective is a healthy relationship,
 * not dunning.
 */

const FEE_EVENTS = Object.freeze({
  FEES_RAISED: 'FeesRaised',
  REMINDER_SENT: 'ReminderSent',
  FOLLOW_UP_STARTED: 'FollowUpStarted',
  CONCESSION_PROPOSED: 'ConcessionProposed',
  CONCESSION_APPROVED: 'ConcessionApproved',
  CONCESSION_DECLINED: 'ConcessionDeclined',
  PAYMENT_RECORDED: 'PaymentRecorded',
  RELATIONSHIP_ESCALATED: 'RelationshipEscalated',
  FEE_RELATIONSHIP_SETTLED: 'FeeRelationshipSettled',
});

/** Warm notification template keys (channel/delivery choice is not made here). */
const FEE_NOTIFICATIONS = Object.freeze({
  FEES_RAISED: 'fees.raised',              // to Guardian — your term fees are ready
  REMINDER: 'fees.reminder',               // to Guardian — a gentle reminder
  FOLLOW_UP: 'fees.follow_up',             // to Guardian — we'd like to help
  CONCESSION_PROPOSAL: 'fees.concession.proposal', // to Principal — approval needed
  CONCESSION_CONFIRMED: 'fees.concession.confirmed', // to Guardian — concession in place
  RECEIPT: 'fees.receipt',                 // to Guardian — payment received, thank you
  ESCALATION: 'fees.escalation',           // to Principal — needs your decision
  SETTLED: 'fees.settled',                 // to Guardian — all settled, thank you
});

const FEE_AUDIT = Object.freeze({
  FEES_RAISED: 'fees.raised',
  REMINDER_SENT: 'fees.reminder.sent',
  FOLLOW_UP_STARTED: 'fees.follow_up.started',
  CONCESSION_PROPOSED: 'fees.concession.proposed',
  CONCESSION_APPROVED: 'fees.concession.approved',
  CONCESSION_DECLINED: 'fees.concession.declined',
  PAYMENT_RECORDED: 'fees.payment.recorded',
  ESCALATED: 'fees.escalated',
  SETTLED: 'fees.settled',
});

module.exports = { FEE_EVENTS, FEE_NOTIFICATIONS, FEE_AUDIT };
