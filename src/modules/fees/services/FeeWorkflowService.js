'use strict';

const BaseService = require('../../../shared/service/BaseService');
const AppError = require('../../../shared/http/AppError');
const { feeRelationshipWorkflow } = require('../workflow/fee-relationship.workflow');
const { RelationshipState } = require('../entities');

const todayIso = () => new Date().toISOString().slice(0, 10);

/**
 * FeeWorkflowService — the module's entry into the workflow engine.
 *
 * Controllers talk to this, never the engine. It also owns the two places a
 * relationship completes automatically to keep friction low: paying the balance
 * in full, or a waiver that clears it — both chain a COMPLETE so the family
 * lands in the healthy SETTLED posture without an extra manual step.
 */
class FeeWorkflowService extends BaseService {
  constructor({ engine, runRepository, feeService, config, logger }) {
    super({ logger });
    this.engine = engine;
    this.runRepository = runRepository;
    this.fees = feeService;
    this.config = config;
    this.definitionId = feeRelationshipWorkflow.id;
  }

  async raise(ctx, payload) {
    const { run } = await this.engine.dispatch(ctx, { definitionId: this.definitionId, command: 'RAISE_FEES', payload });
    return this.status(ctx, run.subjectId);
  }

  async send(ctx, relationshipId, command, payload = {}) {
    const run = await this.runRepository.findBySubject(ctx, relationshipId);
    if (!run) throw AppError.notFound('Fee relationship');
    const { result } = await this.engine.dispatch(ctx, { definitionId: this.definitionId, runId: run.id, command, payload });
    return { ...(await this.status(ctx, relationshipId)), result };
  }

  /** Record a payment; if it clears the balance, settle automatically. */
  async recordPayment(ctx, relationshipId, payload) {
    const afterPay = await this.send(ctx, relationshipId, 'RECORD_PAYMENT', payload);
    if (afterPay.outstanding <= 0 && afterPay.state !== RelationshipState.SETTLED) {
      return this.send(ctx, relationshipId, 'COMPLETE', { reason: 'paid_in_full' });
    }
    return afterPay;
  }

  /** Principal approves a concession; a full waiver that clears the balance settles it. */
  async approveConcession(ctx, relationshipId, payload) {
    const afterApprove = await this.send(ctx, relationshipId, 'APPROVE_CONCESSION', payload);
    if (afterApprove.outstanding <= 0 && afterApprove.state !== RelationshipState.SETTLED) {
      return this.send(ctx, relationshipId, 'COMPLETE', { reason: 'waived' });
    }
    return afterApprove;
  }

  async status(ctx, relationshipId) {
    const rel = await this.fees.getById(ctx, relationshipId);
    const run = await this.runRepository.findBySubject(ctx, relationshipId);
    return this._view(rel, run);
  }

  /** The Accountant's relationship worklist — every family with its posture + next step. */
  async worklist(ctx) {
    const [rels, runs] = await Promise.all([
      this.fees.repository.listAll(ctx),
      this.runRepository.list(ctx, { limit: 10000 }).then((r) => r.items),
    ]);
    const runBySubject = new Map(runs.filter((r) => r.subjectId).map((r) => [r.subjectId, r]));
    return { relationships: rels.map((rel) => this._view(rel, runBySubject.get(rel.id))) };
  }

  /** A Guardian's own relationships (Parent portal). */
  async guardianView(ctx) {
    const rels = await this.fees.repository.listByGuardian(ctx, ctx.userId);
    const out = [];
    for (const rel of rels) {
      // eslint-disable-next-line no-await-in-loop
      const run = await this.runRepository.findBySubject(ctx, rel.id);
      out.push(this._view(rel, run));
    }
    return { relationships: out };
  }

  /** @private Shared projection so every read returns the same shape. */
  _view(rel, run) {
    const outstanding = this.fees.outstanding(rel);
    const overdue = rel.state !== RelationshipState.SETTLED && rel.dueDate < todayIso();
    return {
      relationshipId: rel.id,
      studentId: rel.studentId,
      studentName: rel.studentName,
      grade: rel.grade,
      section: rel.section,
      guardianUserId: rel.guardianUserId,
      guardianName: rel.guardianName,
      term: rel.term,
      feeAmount: rel.feeAmount,
      waiverAmount: rel.waiverAmount || 0,
      netAmount: this.fees.netAmount(rel),
      paidAmount: rel.paidAmount || 0,
      outstanding,
      dueDate: rel.dueDate,
      overdue,
      state: run ? run.state : rel.state,
      runStatus: run ? run.runStatus : null,
      allowedCommands: run ? this.engine.allowedCommands(this.definitionId, run.state) : [],
      reminderCount: rel.reminderCount || 0,
      lastReminderAt: rel.lastReminderAt || null,
      proposedConcession: rel.proposedConcession || null,
      concession: rel.concession || null,
      escalationNote: rel.escalationNote || null,
      payments: rel.payments || [],
      settleReason: rel.settleReason || null,
    };
  }
}

module.exports = FeeWorkflowService;
