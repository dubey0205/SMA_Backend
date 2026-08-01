'use strict';

const BaseService = require('../../../shared/service/BaseService');
const { RelationshipState } = require('../entities');

/**
 * FeeAttentionService — the fee contribution to the Principal's attention surface
 * (the THIRD provider). Its whole point is that the platform never shows one flat
 * "overdue" list: it routes each family to the posture they need — a decision to
 * make, a follow-up that has gone quiet, a reminder that is due, a concession in
 * place, a relationship settled. The backend decides urgency; the UI renders.
 */
const URGENCY_RANK = { critical: 0, high: 1, normal: 2, info: 3 };
const S = RelationshipState;

class FeeAttentionService extends BaseService {
  constructor({ repository, config, logger }) {
    super({ logger });
    this.repository = repository;
    this.config = config;
  }

  _outstanding(rel) {
    return Math.max(0, (rel.feeAmount - (rel.waiverAmount || 0)) - (rel.paidAmount || 0));
  }

  async collect(ctx, now = new Date()) {
    const settings = this.config.forTenant(ctx) || {};
    const followUpAfterDays = settings.followUpAfterDays ?? 7;
    const limit = settings.attention?.recentActivityLimit || 15;
    const today = now.toISOString().slice(0, 10);
    const daysSince = (iso) => (iso ? Math.floor((now.getTime() - new Date(iso).getTime()) / 86400000) : 0);

    const rels = await this.repository.listAll(ctx);

    const describe = (rel, extra = {}) => ({
      relationshipId: rel.id,
      studentId: rel.studentId,
      applicantName: rel.studentName,
      grade: rel.grade,
      section: rel.section,
      outstanding: this._outstanding(rel),
      ...extra,
    });

    // 1. Decisions awaiting the Principal — escalated, often with a proposed concession.
    const decisions = rels
      .filter((r) => r.state === S.ESCALATED)
      .map((r) => describe(r, {
        note: r.proposedConcession
          ? `${r.proposedConcession.type.replace(/_/g, ' ')} proposed`
          : (r.escalationNote || 'Escalated for your decision'),
      }))
      .sort((a, b) => b.outstanding - a.outstanding);

    // 2. Families awaiting a follow-up — a reminder that has gone quiet.
    const followUps = rels
      .filter((r) => r.state === S.REMINDER && daysSince(r.lastReminderAt) >= followUpAfterDays)
      .map((r) => describe(r, { note: `reminded ${r.reminderCount}× · ${daysSince(r.lastReminderAt)}d ago` }))
      .sort((a, b) => b.outstanding - a.outstanding);

    // 3. Reminders due — past the due date, no gentle nudge sent yet.
    const remindersDue = rels
      .filter((r) => r.state === S.AWAITING && r.dueDate < today && (r.reminderCount || 0) === 0)
      .map((r) => describe(r, { note: 'a gentle reminder is appropriate' }));

    // 4. Concessions in place (acknowledged — the school has adapted the ask).
    const inConcession = rels.filter((r) => r.state === S.CONCESSION).map((r) => describe(r));

    // 5. Recently settled (healthy again).
    const settled = rels.filter((r) => r.state === S.SETTLED);

    const outstandingTotal = rels
      .filter((r) => r.state !== S.SETTLED)
      .reduce((sum, r) => sum + this._outstanding(r), 0);

    // Recent activity — settlements and payments, most recent first.
    const activity = [];
    for (const r of rels) {
      if (r.settledAt) activity.push({ at: r.settledAt, event: 'Fees settled', summary: `${r.studentName} — ${r.term} (${(r.settleReason || '').replace(/_/g, ' ')}).`, applicantName: r.studentName });
      const lastPay = (r.payments || [])[(r.payments || []).length - 1];
      if (lastPay) activity.push({ at: lastPay.at, event: 'Payment recorded', summary: `${r.studentName} — ₹${lastPay.amount.toLocaleString('en-IN')} received.`, applicantName: r.studentName });
    }
    activity.sort((a, b) => String(b.at).localeCompare(String(a.at)));

    const cards = [
      {
        key: 'fee_decisions',
        title: 'Fee decisions awaiting you',
        urgency: decisions.length ? 'critical' : 'info',
        actionRequired: decisions.length > 0,
        count: decisions.length,
        items: decisions,
        action: 'Approve a concession, or decide how to proceed',
        emptyMessage: 'No fee decisions are waiting on you.',
      },
      {
        key: 'fee_follow_ups',
        title: 'Families awaiting a follow-up',
        urgency: followUps.length ? 'high' : 'info',
        actionRequired: followUps.length > 0,
        count: followUps.length,
        items: followUps,
        action: 'A reminder has gone quiet — a personal follow-up may help',
        emptyMessage: 'No reminders have gone unanswered.',
      },
      {
        key: 'fee_reminders_due',
        title: 'Gentle reminders due',
        urgency: remindersDue.length ? 'normal' : 'info',
        actionRequired: remindersDue.length > 0,
        count: remindersDue.length,
        items: remindersDue,
        action: 'Send a friendly reminder',
        emptyMessage: 'Every family within grace has been reminded.',
      },
      {
        key: 'fee_in_concession',
        title: 'Concessions in place',
        urgency: 'info',
        actionRequired: false,
        count: inConcession.length,
        items: inConcession,
        action: 'Acknowledged — the school has adapted the ask',
        emptyMessage: 'No concessions are currently in place.',
      },
      {
        key: 'fee_settled',
        title: 'Fees settled',
        urgency: 'info',
        actionRequired: false,
        count: settled.length,
        items: [],
        summary: { total: settled.length },
        action: 'Acknowledged — relationships healthy',
        emptyMessage: 'No fee relationships settled yet.',
      },
    ];

    cards.sort((a, b) =>
      URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] ||
      Number(b.actionRequired) - Number(a.actionRequired) ||
      b.count - a.count);

    return {
      source: 'fees',
      cards,
      activity: activity.slice(0, limit),
      totals: { outstanding: outstandingTotal, awaitingDecision: decisions.length, awaitingFollowUp: followUps.length },
    };
  }
}

module.exports = FeeAttentionService;
