'use strict';

const BaseService = require('../../../shared/service/BaseService');
const AppError = require('../../../shared/http/AppError');
const { studentDevelopmentWorkflow } = require('../workflow/student-development.workflow');
const { CaseState } = require('../entities');

/**
 * DevelopmentWorkflowService — the module's entry into the workflow engine, plus
 * the read models the workspace needs: the case worklist, the "students who could
 * use support" hand-off from Attendance, and a student's growth profile.
 */
class DevelopmentWorkflowService extends BaseService {
  constructor({ engine, runRepository, developmentService, config, logger }) {
    super({ logger });
    this.engine = engine;
    this.runRepository = runRepository;
    this.dev = developmentService;
    this.config = config;
    this.definitionId = studentDevelopmentWorkflow.id;
  }

  async openCase(ctx, payload) {
    const { run, result } = await this.engine.dispatch(ctx, { definitionId: this.definitionId, command: 'OPEN_CASE', payload });
    return { ...(await this.caseView(ctx, run.subjectId)), recommendations: result.recommendations };
  }

  async send(ctx, caseId, command, payload = {}) {
    const run = await this.runRepository.findBySubject(ctx, caseId);
    if (!run) throw AppError.notFound('Support case');
    const { result } = await this.engine.dispatch(ctx, { definitionId: this.definitionId, runId: run.id, command, payload });
    return { ...(await this.caseView(ctx, caseId)), result };
  }

  async caseView(ctx, caseId) {
    const c = await this.dev.getCase(ctx, caseId);
    const run = await this.runRepository.findBySubject(ctx, caseId);
    return this._view(c, run, ctx);
  }

  /** The support worklist + the at-risk hand-off queue (from the Attendance flag). */
  async worklist(ctx) {
    const [cases, runs, flags] = await Promise.all([
      this.dev.cases.listAll(ctx),
      this.runRepository.list(ctx, { limit: 10000 }).then((r) => r.items),
      this.dev.atRisk.listOpen(ctx),
    ]);
    const runBySubject = new Map(runs.filter((r) => r.subjectId).map((r) => [r.subjectId, r]));
    const openCaseStudentIds = new Set(cases.filter((c) => c.state !== CaseState.CLOSED).map((c) => c.studentId));

    // Students Attendance flagged At-Risk who don't yet have an open support case.
    const needsSupport = flags
      .filter((f) => !openCaseStudentIds.has(f.studentId))
      .map((f) => ({
        studentId: f.studentId, studentName: f.studentName, grade: f.grade, section: f.section,
        flagId: f.id, dimension: 'attendance', percent: f.percentageAtBreach, threshold: f.thresholdInForce,
      }));

    return { needsSupport, cases: cases.map((c) => this._view(c, runBySubject.get(c.id), ctx)) };
  }

  async studentProfile(ctx, studentId) {
    return this.dev.studentProfile(ctx, studentId);
  }

  async recordObservation(ctx, payload) {
    return this.dev.recordObservation(ctx, payload);
  }

  /** @private Shared case projection. */
  _view(c, run, ctx) {
    return {
      caseId: c.id,
      studentId: c.studentId,
      studentName: c.studentName,
      grade: c.grade,
      section: c.section,
      dimension: c.dimension,
      concern: c.concern,
      evidence: c.evidence || [],
      state: run ? run.state : c.state,
      runStatus: run ? run.runStatus : null,
      allowedCommands: run ? this.engine.allowedCommands(this.definitionId, run.state) : [],
      recommendations: this.config.recommendationsFor(ctx, c.dimension),
      plan: c.plan || null,
      approvedBy: c.approvedBy || null,
      reviews: c.reviews || [],
      recognition: c.recognition || null,
      notes: c.notes || [],
      closeReason: c.closeReason || null,
      openedAt: c.createdAt,
    };
  }
}

module.exports = DevelopmentWorkflowService;
