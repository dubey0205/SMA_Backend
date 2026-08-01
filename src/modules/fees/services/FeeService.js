'use strict';

const BaseService = require('../../../shared/service/BaseService');
const AppError = require('../../../shared/http/AppError');
const { nowIso } = require('../../../shared/utils/id');
const { RelationshipState, ConcessionType, SettleReason } = require('../entities');

/**
 * FeeService — all Fee Relationship business logic.
 *
 * The workflow definition orchestrates postures; this service does the work and
 * enforces the locked money rules: concessions REDUCE only and are recorded with
 * the approving Principal + reason (FD-005/BR-8); a payment can never exceed the
 * outstanding balance (overpayment is rejected — advance credit is a future
 * capability); payments are an append-only ledger, never deleted (BR-10).
 */
class FeeService extends BaseService {
  constructor({ repository, logger }) {
    super({ logger });
    this.repository = repository;
  }

  async getById(ctx, id) {
    return this.ensureFound(await this.repository.findById(ctx, id), 'Fee relationship');
  }

  netAmount(rel) { return rel.feeAmount - (rel.waiverAmount || 0); }
  outstanding(rel) { return Math.max(0, this.netAmount(rel) - (rel.paidAmount || 0)); }

  /** Open the fee relationship for a Student's term (billed to the Primary Guardian). */
  async raise(ctx, input, config) {
    const existing = await this.repository.findByStudentTerm(ctx, input.studentId, input.term);
    if (existing) throw new AppError('A fee relationship already exists for this student and term', 409, 'FEE_RELATIONSHIP_EXISTS', { id: existing.id });
    return this.repository.create(ctx, {
      studentId: input.studentId,
      studentName: input.studentName,
      grade: input.grade,
      section: input.section,
      guardianUserId: input.guardianUserId,
      guardianName: input.guardianName,
      term: input.term,
      feeAmount: input.feeAmount ?? config.termFeeAmount,
      waiverAmount: 0,
      paidAmount: 0,
      dueDate: input.dueDate,
      state: RelationshipState.AWAITING,
      reminderCount: 0,
      lastReminderAt: null,
      followUpAt: null,
      proposedConcession: null,
      concession: null,
      escalationNote: null,
      payments: [],
      settledAt: null,
      settleReason: null,
    });
  }

  async setState(ctx, id, state, patch = {}) {
    return this.repository.update(ctx, id, { state, ...patch });
  }

  async applyReminder(ctx, id) {
    const rel = await this.getById(ctx, id);
    return this.repository.update(ctx, id, { reminderCount: (rel.reminderCount || 0) + 1, lastReminderAt: nowIso() });
  }

  async applyFollowUp(ctx, id) {
    return this.repository.update(ctx, id, { followUpAt: nowIso() });
  }

  async applyProposal(ctx, id, { type, value, note }) {
    this.ensure(Object.values(ConcessionType).includes(type), `Unknown concession type "${type}"`, 422, 'INVALID_CONCESSION_TYPE');
    return this.repository.update(ctx, id, {
      proposedConcession: { type, value, note: note || null, proposedBy: ctx.userId || null, proposedAt: nowIso() },
    });
  }

  /** Principal approves the standing proposal — applies it (reduce-only, recorded). */
  async applyApproval(ctx, id, { reason }) {
    const rel = await this.getById(ctx, id);
    const proposal = rel.proposedConcession;
    this.ensure(proposal, 'There is no concession proposed to approve', 409, 'NO_PROPOSED_CONCESSION');

    const patch = {
      concession: { type: proposal.type, value: proposal.value, approvedBy: ctx.userId || null, approvedAt: nowIso(), reason: reason || proposal.note || null },
      proposedConcession: null,
    };

    if (proposal.type === ConcessionType.WAIVER) {
      const percent = Math.max(0, Math.min(100, Number(proposal.value) || 0));
      const raw = Math.round((rel.feeAmount * percent) / 100);
      // Reduce-only, and never below what has already been paid (no implied refund).
      patch.waiverAmount = Math.min(raw, rel.feeAmount - (rel.paidAmount || 0));
    } else if (proposal.type === ConcessionType.EXTENSION) {
      patch.dueDate = String(proposal.value); // a later due date
    }
    // INSTALLMENT_PLAN changes no amount — the arrangement itself is the concession.

    return this.repository.update(ctx, id, patch);
  }

  async applyDecline(ctx, id) {
    return this.repository.update(ctx, id, { proposedConcession: null });
  }

  async applyEscalation(ctx, id, { note }) {
    return this.repository.update(ctx, id, { escalationNote: note || null });
  }

  /** Record a payment from the Guardian. Never exceeds outstanding (BR); never deleted. */
  async applyPayment(ctx, id, { amount, method, reference }) {
    const rel = await this.getById(ctx, id);
    const amt = Number(amount);
    this.ensure(amt > 0, 'A payment must be a positive amount', 422, 'INVALID_PAYMENT');
    const out = this.outstanding(rel);
    if (amt > out) {
      throw new AppError('Payment exceeds the outstanding balance', 422, 'OVERPAYMENT', { outstanding: out, received: amt });
    }
    const receiptNo = `RCPT-${(rel.term || '').replace(/[^0-9A-Za-z]/g, '')}-${String((rel.payments || []).length + 1).padStart(3, '0')}`;
    const payment = { amount: amt, method: method || 'cash', reference: reference || receiptNo, receiptNo, at: nowIso(), recordedBy: ctx.userId || null };
    return this.repository.update(ctx, id, { paidAmount: (rel.paidAmount || 0) + amt, payments: [...(rel.payments || []), payment] });
  }

  async applySettlement(ctx, id, reason) {
    return this.repository.update(ctx, id, {
      state: RelationshipState.SETTLED,
      settledAt: nowIso(),
      settleReason: reason || SettleReason.PAID_IN_FULL,
    });
  }
}

module.exports = FeeService;
