'use strict';

const BaseService = require('../../../shared/service/BaseService');
const { CaseState, ReviewOutcome } = require('../entities');

/**
 * DevelopmentAttentionService — the Student Development contribution to the
 * Principal's attention surface (the FOURTH provider). It answers the capability's
 * questions — who needs support, whose plan awaits a decision, which plans are due
 * for review, who is showing improvement, who is ready to be recognised — giving
 * the surface its positive half, not just the deficit.
 */
const URGENCY_RANK = { critical: 0, high: 1, normal: 2, info: 3 };
const S = CaseState;

class DevelopmentAttentionService extends BaseService {
  constructor({ caseRepository, atRiskRepository, config, logger }) {
    super({ logger });
    this.cases = caseRepository;
    this.atRisk = atRiskRepository;
    this.config = config;
  }

  async collect(ctx, now = new Date()) {
    const settings = this.config.forTenant(ctx) || {};
    const limit = settings.attention?.recentActivityLimit || 15;
    const today = now.toISOString().slice(0, 10);

    const [cases, flags] = await Promise.all([this.cases.listAll(ctx), this.atRisk.listOpen(ctx)]);
    const openCaseStudentIds = new Set(cases.filter((c) => c.state !== S.CLOSED).map((c) => c.studentId));
    const latestOutcome = (c) => (c.reviews && c.reviews.length ? c.reviews[c.reviews.length - 1].outcome : null);
    const item = (c, note) => ({ caseId: c.id, studentId: c.studentId, applicantName: c.studentName, grade: c.grade, section: c.section, note });

    // 1. Students Attendance flagged who don't yet have a support case (the hand-off).
    const needsSupport = flags
      .filter((f) => !openCaseStudentIds.has(f.studentId))
      .map((f) => ({ studentId: f.studentId, applicantName: f.studentName, grade: f.grade, section: f.section, note: `attendance ${f.percentageAtBreach}%` }));

    const awaitingApproval = cases.filter((c) => c.state === S.PLAN_PROPOSED).map((c) => item(c, `${(c.plan?.type || '').replace(/_/g, ' ')} proposed`));
    const dueReview = cases.filter((c) => c.state === S.ACTIVE && c.plan && c.plan.reviewDate <= today).map((c) => item(c, `review due ${c.plan.reviewDate}`));
    const noImprovement = cases.filter((c) => c.state === S.REVIEW && latestOutcome(c) === ReviewOutcome.NO_CHANGE).map((c) => item(c, 'no change — consider escalating'));
    const readyRecognition = cases.filter((c) => c.state === S.REVIEW && latestOutcome(c) === ReviewOutcome.IMPROVED).map((c) => item(c, 'improved — recognise this'));
    const recognised = cases.filter((c) => c.state === S.IMPROVED).map((c) => item(c, c.recognition?.note || 'growth recognised'));

    // Activity — recognitions and closures, most recent first.
    const activity = [];
    for (const c of cases) {
      if (c.recognition) activity.push({ at: c.recognition.at, event: 'Growth recognised', summary: `${c.studentName} — ${c.recognition.note}`, applicantName: c.studentName });
      if (c.closedAt) activity.push({ at: c.closedAt, event: 'Support closed', summary: `${c.studentName} — ${(c.closeReason || '').replace(/_/g, ' ')}.`, applicantName: c.studentName });
    }
    activity.sort((a, b) => String(b.at).localeCompare(String(a.at)));

    const cards = [
      { key: 'dev_needs_support', title: 'Students who could use support', urgency: needsSupport.length ? 'high' : 'info', actionRequired: needsSupport.length > 0, count: needsSupport.length, items: needsSupport, action: 'Review the signal and decide whether to open support', emptyMessage: 'No students are waiting to be looked at.' },
      { key: 'dev_awaiting_approval', title: 'Support plans awaiting your approval', urgency: awaitingApproval.length ? 'critical' : 'info', actionRequired: awaitingApproval.length > 0, count: awaitingApproval.length, items: awaitingApproval, action: 'Approve the plan so it can begin', emptyMessage: 'No plans are awaiting approval.' },
      { key: 'dev_due_review', title: 'Plans due for review', urgency: dueReview.length ? 'high' : 'info', actionRequired: dueReview.length > 0, count: dueReview.length, items: dueReview, action: 'Record whether the student has improved', emptyMessage: 'No plans are due for review.' },
      { key: 'dev_no_improvement', title: 'Plans showing no improvement', urgency: noImprovement.length ? 'high' : 'info', actionRequired: noImprovement.length > 0, count: noImprovement.length, items: noImprovement, action: 'Reshape the plan or escalate', emptyMessage: 'No plans have stalled.' },
      { key: 'dev_ready_recognition', title: 'Students ready for recognition', urgency: readyRecognition.length ? 'normal' : 'info', actionRequired: readyRecognition.length > 0, count: readyRecognition.length, items: readyRecognition, action: 'Recognise their growth', emptyMessage: 'None waiting to be recognised.' },
      { key: 'dev_recognised', title: 'Students recognised for growth', urgency: 'info', actionRequired: false, count: recognised.length, items: recognised, summary: { total: recognised.length }, action: 'Acknowledged — growth celebrated', emptyMessage: 'No recognitions yet.' },
    ];

    cards.sort((a, b) => URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] || Number(b.actionRequired) - Number(a.actionRequired) || b.count - a.count);

    return {
      source: 'development',
      cards,
      activity: activity.slice(0, limit),
      totals: { needingSupport: needsSupport.length, awaitingApproval: awaitingApproval.length, recognised: recognised.length },
    };
  }
}

module.exports = DevelopmentAttentionService;
