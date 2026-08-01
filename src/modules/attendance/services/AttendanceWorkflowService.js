'use strict';

const BaseService = require('../../../shared/service/BaseService');
const AppError = require('../../../shared/http/AppError');
const { dailyAttendanceWorkflow } = require('../workflow/daily-attendance.workflow');

/** Working-day date (YYYY-MM-DD) in the server's locale. */
const todayIso = () => new Date().toISOString().slice(0, 10);

/**
 * AttendanceWorkflowService — the module's entry point into the workflow engine.
 *
 * Controllers talk to this, never to the engine directly. It resolves the run
 * driving an Attendance Session and dispatches commands; the engine enforces
 * whether each command is legal from the current state.
 */
class AttendanceWorkflowService extends BaseService {
  constructor({ engine, runRepository, attendanceService, sectionRepository, config, logger }) {
    super({ logger });
    this.engine = engine;
    this.runRepository = runRepository;
    this.attendance = attendanceService;
    this.sections = sectionRepository;
    this.config = config;
    this.definitionId = dailyAttendanceWorkflow.id;
  }

  /**
   * Open (or resume) the due Session for a Section. Idempotent: a Section's
   * register for a given date+session exists at most once (domain invariant), so
   * a second open simply returns the existing register.
   */
  async openSession(ctx, { sectionId, date, sessionKey }) {
    const day = date || todayIso();
    const key = sessionKey || (this.config.forTenant(ctx)?.sessions?.[0]?.key) || 'morning';

    const existing = await this.attendance.findExisting(ctx, { sectionId, date: day, sessionKey: key });
    if (existing) return this.status(ctx, existing.id);

    const { run } = await this.engine.dispatch(ctx, {
      definitionId: this.definitionId,
      command: 'OPEN_SESSION',
      payload: { sectionId, date: day, sessionKey: key },
    });
    return this.status(ctx, run.subjectId);
  }

  /** Advance a session by dispatching a command (MARK_ATTENDANCE / SUBMIT_SESSION). */
  async send(ctx, sessionId, command, payload = {}) {
    const run = await this.runRepository.findBySubject(ctx, sessionId);
    if (!run) throw AppError.notFound('Attendance session');
    const { result } = await this.engine.dispatch(ctx, { definitionId: this.definitionId, runId: run.id, command, payload });
    const status = await this.status(ctx, sessionId);
    return { ...status, result };
  }

  /** Full session view: state, roster+marks, and what may happen next. */
  async status(ctx, sessionId) {
    const session = await this.attendance.getSession(ctx, sessionId);
    const run = await this.runRepository.findBySubject(ctx, sessionId);
    return {
      sessionId: session.id,
      sectionId: session.sectionId,
      grade: session.grade,
      section: session.section,
      date: session.date,
      sessionKey: session.sessionKey,
      sessionLabel: session.sessionLabel,
      state: run ? run.state : session.state,
      runStatus: run ? run.runStatus : null,
      allowedCommands: run ? this.engine.allowedCommands(this.definitionId, run.state) : [],
      submittedBy: session.submittedBy || null,
      submittedAt: session.submittedAt || null,
      marks: session.marks,
    };
  }

  /**
   * The Teacher's day: every Section they take, with today's session status —
   * the "attendance due now" list.
   */
  async today(ctx, { date } = {}) {
    const day = date || todayIso();
    const key = this.config.forTenant(ctx)?.sessions?.[0]?.key || 'morning';
    const sections = ctx.role === 'teacher'
      ? await this.sections.listForTeacher(ctx, ctx.userId)
      : await this.sections.listAll(ctx);

    const out = [];
    for (const s of sections) {
      // eslint-disable-next-line no-await-in-loop
      const session = await this.attendance.findExisting(ctx, { sectionId: s.id, date: day, sessionKey: key });
      out.push({
        sectionId: s.id,
        grade: s.grade,
        section: s.section,
        date: day,
        sessionKey: key,
        sessionId: session ? session.id : null,
        state: session ? session.state : 'NOT_STARTED',
      });
    }
    return { date: day, sessions: out };
  }
}

module.exports = AttendanceWorkflowService;
