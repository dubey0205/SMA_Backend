'use strict';

/**
 * Fee Relationship domain (Workflow 3).
 *
 * Founder direction (2026-07-30): this is NOT a payment/collections module. The
 * subject is a **Fee Relationship** — the school's ongoing financial
 * relationship with one family for one term — and its states are *communication
 * postures*, each a deliberate, friction-reducing stance rather than a generic
 * "unpaid invoice".
 *
 * Locked constraints honoured (docs):
 *  - **FD-002** every Student has exactly one Primary Guardian who is billed;
 *    modelled as a single Student → Primary-Guardian edge (no joint liability).
 *  - **FD-005 / BR-8** a Waiver/Concession only REDUCES the amount, needs the
 *    Principal's approval (the Accountant may propose, not grant), and is
 *    policy-as-data. Refund is a separate configurable workflow — not here.
 *  - **BR-10/11/12, D-006** nothing is deleted; payments are an append-only
 *    ledger on the relationship; everything is School + Academic-Year scoped.
 *  - **D-005** every message is a raised Notification/Event, never sent inline.
 *  - Single-Student scope per relationship; consolidated sibling invoicing is
 *    an OPEN founder decision (CR-3) and is deliberately not invented here.
 *
 * @typedef {import('../../domain/entities/BaseEntity').BaseEntity} BaseEntity
 */

/**
 * Relationship postures — the workflow states. Each is a distinct kind of
 * conversation the school chooses to have with the family (never "unpaid" flat).
 */
const RelationshipState = Object.freeze({
  AWAITING: 'AWAITING',       // fees set, within grace — healthy, no pressure
  REMINDER: 'REMINDER',       // a gentle reminder has been sent
  FOLLOW_UP: 'FOLLOW_UP',     // a personal follow-up is underway
  ESCALATED: 'ESCALATED',     // raised to the Principal for a considered decision
  CONCESSION: 'CONCESSION',   // an approved concession/arrangement is in effect
  SETTLED: 'SETTLED',         // resolved — paid, waived, or arranged (terminal)
});

/** Concession kinds a School may offer (existence/limits are policy-as-data, FD-005). */
const ConcessionType = Object.freeze({
  WAIVER: 'waiver',                 // reduce the amount (scholarship / hardship / sibling)
  INSTALLMENT_PLAN: 'installment_plan', // pay over agreed instalments
  EXTENSION: 'extension',           // a later due date
});

/** Why a relationship reached its healthy, settled end. */
const SettleReason = Object.freeze({
  PAID_IN_FULL: 'paid_in_full',
  WAIVED: 'waived',
  ARRANGED: 'arranged',
  WRITTEN_OFF: 'written_off',
});

/**
 * @typedef {BaseEntity & {
 *   studentId: string, studentName: string, grade: string, section: string,
 *   guardianUserId: string, guardianName: string,
 *   term: string, feeAmount: number, waiverAmount: number, paidAmount: number,
 *   dueDate: string, state: string,
 *   reminderCount: number, lastReminderAt: string|null, followUpAt: string|null,
 *   proposedConcession: { type: string, value: number|string, note?: string, proposedBy: string, proposedAt: string }|null,
 *   concession: { type: string, value: number|string, approvedBy: string, approvedAt: string, reason: string }|null,
 *   escalationNote: string|null,
 *   payments: Array<{ amount: number, method: string, reference: string, receiptNo: string, at: string, recordedBy: string }>,
 *   settledAt: string|null, settleReason: string|null
 * }} FeeRelationship
 */

module.exports = { RelationshipState, ConcessionType, SettleReason };
