'use strict';

const BaseService = require('../../../shared/service/BaseService');
const { nowIso } = require('../../../shared/utils/id');
const { CaseState, ReviewOutcome } = require('../entities');

const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

/**
 * DevelopmentService — all Student Development business logic.
 *
 * The workflow orchestrates postures; this service does the work and holds the
 * two philosophy-critical behaviours: it only ever PROPOSES interventions (from
 * the School's menu, per dimension) for a human to choose, and it fuses the
 * platform's real signals — the Attendance At-Risk flag, teacher observations,
 * and case history — into a growth profile without scoring the child.
 */
class DevelopmentService extends BaseService {
  constructor({ caseRepository, observationRepository, studentRepository, atRiskRepository, timelineService, config, logger }) {
    super({ logger });
    this.cases = caseRepository;
    this.observations = observationRepository;
    this.students = studentRepository;
    this.atRisk = atRiskRepository;
    this.timeline = timelineService;
    this.config = config;
  }

  async getCase(ctx, id) {
    return this.ensureFound(await this.cases.findById(ctx, id), 'Support case');
  }

  /** Interventions the platform PROPOSES for a dimension (the human then chooses). */
  recommendationsFor(ctx, dimension) {
    return this.config.recommendationsFor(ctx, dimension);
  }

  /**
   * Open a support case: record the concern + evidence. If it came from an
   * Attendance At-Risk flag, consume that flag (the documented hand-off).
   */
  async open(ctx, input) {
    const dup = await this.cases.findOpenByStudent(ctx, input.studentId);
    if (dup) return dup; // one open case per student at a time (idempotent for the demo)

    const created = await this.cases.create(ctx, {
      studentId: input.studentId,
      studentName: input.studentName,
      grade: input.grade,
      section: input.section,
      dimension: input.dimension,
      concern: input.concern,
      evidence: input.evidence || [],
      linkedFlagId: input.linkedFlagId || null,
      state: CaseState.IDENTIFIED,
      plan: null,
      approvedBy: null, approvedAt: null, rejectionReason: null,
      reviews: [], recognition: null,
      notes: [],
      openedBy: ctx.userId || null,
      closedAt: null, closeReason: null,
    });

    if (input.linkedFlagId) {
      const flag = await this.atRisk.findById(ctx, input.linkedFlagId);
      if (flag) await this.atRisk.update(ctx, flag.id, { status: 'actioned', caseId: created.id });
    }

    await this.timeline.append(ctx, input.studentId, input.studentName, {
      event: 'Support started', kind: 'concern',
      summary: `A ${input.dimension} concern was noted: ${input.concern}.`,
    });
    return created;
  }

  async setState(ctx, id, state, patch = {}) {
    return this.cases.update(ctx, id, { state, ...patch });
  }

  async proposePlan(ctx, id, { type, owner, steps, reviewInDays }, config) {
    const c = await this.getCase(ctx, id);
    const plan = {
      type, owner: owner || 'teacher', steps: steps || '',
      reviewDate: addDays(Number(reviewInDays) || config.defaultReviewDays || 14),
      proposedBy: ctx.userId || null,
    };
    const updated = await this.cases.update(ctx, id, { plan, rejectionReason: null });
    await this.timeline.append(ctx, c.studentId, c.studentName, {
      event: 'Plan proposed', kind: 'action',
      summary: `A plan was proposed (${type.replace(/_/g, ' ')}), for review by ${plan.reviewDate}.`,
    });
    return updated;
  }

  async approvePlan(ctx, id) {
    const c = await this.getCase(ctx, id);
    const updated = await this.cases.update(ctx, id, { approvedBy: ctx.userId || null, approvedAt: nowIso() });
    await this.timeline.append(ctx, c.studentId, c.studentName, {
      event: 'Plan approved', kind: 'action',
      summary: `The ${c.plan.type.replace(/_/g, ' ')} plan was approved and is now underway.`,
    });
    return updated;
  }

  async rejectPlan(ctx, id, { reason }) {
    const c = await this.getCase(ctx, id);
    const updated = await this.cases.update(ctx, id, { rejectionReason: reason || null, plan: null });
    await this.timeline.append(ctx, c.studentId, c.studentName, {
      event: 'Plan sent back', kind: 'action', summary: `The proposed plan was sent back${reason ? `: ${reason}` : ''}.`,
    });
    return updated;
  }

  async addNote(ctx, id, { note }) {
    const c = await this.getCase(ctx, id);
    const entry = { at: nowIso(), note, by: ctx.userId || null };
    const updated = await this.cases.update(ctx, id, { notes: [...(c.notes || []), entry] });
    await this.timeline.append(ctx, c.studentId, c.studentName, { event: 'Progress note', kind: 'progress', summary: note });
    return updated;
  }

  async recordReview(ctx, id, { outcome, note }) {
    const c = await this.getCase(ctx, id);
    const review = { at: nowIso(), outcome, note: note || '', by: ctx.userId || null };
    const updated = await this.cases.update(ctx, id, { reviews: [...(c.reviews || []), review] });
    await this.timeline.append(ctx, c.studentId, c.studentName, {
      event: 'Reviewed', kind: outcome === ReviewOutcome.IMPROVED ? 'progress' : 'action',
      summary: `Reviewed — ${outcome.replace(/_/g, ' ')}${note ? `: ${note}` : ''}.`,
    });
    return updated;
  }

  async recognise(ctx, id, { note }) {
    const c = await this.getCase(ctx, id);
    const updated = await this.cases.update(ctx, id, { recognition: { note: note || 'Growth recognised', at: nowIso(), by: ctx.userId || null } });
    await this.timeline.append(ctx, c.studentId, c.studentName, {
      event: 'Recognised', kind: 'recognition', summary: note || `${c.studentName} showed real improvement — recognised.`,
    });
    return updated;
  }

  async extendReview(ctx, id, { reviewInDays }, config) {
    const c = await this.getCase(ctx, id);
    const plan = { ...c.plan, reviewDate: addDays(Number(reviewInDays) || config.defaultReviewDays || 14) };
    return this.cases.update(ctx, id, { plan });
  }

  async close(ctx, id, { reason }) {
    const c = await this.getCase(ctx, id);
    const updated = await this.cases.update(ctx, id, { state: CaseState.CLOSED, closedAt: nowIso(), closeReason: reason || 'resolved' });
    await this.timeline.append(ctx, c.studentId, c.studentName, {
      event: 'Support closed', kind: c.recognition ? 'recognition' : 'action', summary: `Support closed (${(reason || 'resolved').replace(/_/g, ' ')}).`,
    });
    return updated;
  }

  /** Record a qualitative teacher observation (a note, never a score). */
  async recordObservation(ctx, { studentId, studentName, category, note, sentiment, sensitive }) {
    const obs = await this.observations.create(ctx, {
      studentId, category, note, sentiment: sentiment || 'neutral', sensitive: Boolean(sensitive), by: ctx.userId || null,
    });
    await this.timeline.append(ctx, studentId, studentName, {
      event: sentiment === 'strength' ? 'Strength noted' : 'Observation',
      kind: sentiment === 'strength' ? 'recognition' : 'progress',
      summary: sensitive ? 'A confidential observation was recorded.' : note,
    });
    return obs;
  }

  /**
   * A student's growth profile — attendance signal + observations (as strengths /
   * areas to grow) + case history + the growth timeline. No score, no ranking.
   */
  async studentProfile(ctx, studentId) {
    const [student, cases, observations, timeline, atRiskFlags] = await Promise.all([
      this.students.findById(ctx, studentId),
      this.cases.listByStudent(ctx, studentId),
      this.observations.listByStudent(ctx, studentId),
      this.timeline.getFor(ctx, studentId),
      this.atRisk.listOpen(ctx),
    ]);
    const attendanceFlag = atRiskFlags.find((f) => f.studentId === studentId) || null;
    const visibleObs = observations.filter((o) => !o.sensitive);
    return {
      studentId,
      studentName: student ? `${student.firstName} ${student.lastName}` : (cases[0]?.studentName || 'Student'),
      grade: student?.grade || cases[0]?.grade || null,
      section: student?.section || cases[0]?.section || null,
      signals: {
        attendanceAtRisk: attendanceFlag ? { percent: attendanceFlag.percentageAtBreach, threshold: attendanceFlag.thresholdInForce } : null,
      },
      strengths: visibleObs.filter((o) => o.sentiment === 'strength').map((o) => ({ note: o.note, category: o.category, at: o.createdAt })),
      areasToGrow: visibleObs.filter((o) => o.sentiment === 'concern').map((o) => ({ note: o.note, category: o.category, at: o.createdAt })),
      observations: visibleObs.map((o) => ({ id: o.id, category: o.category, note: o.note, sentiment: o.sentiment, at: o.createdAt })),
      cases: cases.map((c) => ({ id: c.id, dimension: c.dimension, concern: c.concern, state: c.state, plan: c.plan, recognition: c.recognition, openedAt: c.createdAt })),
      timeline: timeline ? timeline.entries : [],
    };
  }
}

module.exports = DevelopmentService;
