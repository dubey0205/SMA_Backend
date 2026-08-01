'use strict';

const BaseService = require('../../../shared/service/BaseService');
const AppError = require('../../../shared/http/AppError');
const { nowIso } = require('../../../shared/utils/id');
const { AttendanceStatus, POSITIVE_STATUSES, SessionState } = require('../entities');

const ALLOWED = new Set(Object.values(AttendanceStatus));

/**
 * AttendanceService — all attendance business logic (BR-2…BR-12).
 *
 * The workflow definition orchestrates; this service does the work: it builds the
 * roster, honours approved Leave as Excused, records marks, enforces the
 * completeness rule at submission, computes Attendance Percentage (Present or
 * Excused over expected Sessions — BR-6) and raises At-Risk flags below the
 * School threshold (BR-7), storing the threshold in force (audit requirement).
 */
class AttendanceService extends BaseService {
  constructor({ sessionRepository, sectionRepository, studentRepository, leaveRepository, atRiskRepository, logger }) {
    super({ logger });
    this.sessions = sessionRepository;
    this.sections = sectionRepository;
    this.students = studentRepository;
    this.leaves = leaveRepository;
    this.atRisk = atRiskRepository;
  }

  async getSession(ctx, sessionId) {
    return this.ensureFound(await this.sessions.findById(ctx, sessionId), 'Attendance session');
  }

  async findExisting(ctx, key) {
    return this.sessions.findBySessionKey(ctx, key);
  }

  /**
   * Open the due Session for a Section: pre-load the roster, and pre-mark any
   * student on approved Leave as Excused (BR-4). Marking happens afterwards.
   */
  async openSession(ctx, { sectionId, date, sessionKey }, config) {
    const section = await this.ensureFound(await this.sections.findById(ctx, sectionId), 'Section');
    const sessionDef = (config.sessions || []).find((s) => s.key === sessionKey) || { key: sessionKey, label: sessionKey };

    const roster = await this.students.listBySection(ctx, sectionId);
    this.ensure(roster.length > 0, `No students are enrolled in ${section.grade} ${section.section}`, 409, 'EMPTY_ROSTER');

    const marks = [];
    for (const student of roster) {
      // eslint-disable-next-line no-await-in-loop
      const leave = await this.leaves.approvedFor(ctx, student.id, date);
      marks.push({
        studentId: student.id,
        studentName: `${student.firstName} ${student.lastName}`,
        rollNo: student.rollNo || 0,
        status: leave ? AttendanceStatus.EXCUSED : null,
        leaveId: leave ? leave.id : null,
        note: leave ? 'Approved leave' : null,
        markedBy: null,
        markedAt: null,
      });
    }

    return this.sessions.create(ctx, {
      sectionId,
      grade: section.grade,
      section: section.section,
      date,
      sessionKey: sessionDef.key,
      sessionLabel: sessionDef.label,
      state: SessionState.OPEN,
      marks,
      submittedBy: null,
      submittedAt: null,
    });
  }

  /** Record/overwrite marks for named students (BR-2 validity; roster membership). */
  async recordMarks(ctx, sessionId, incoming) {
    const session = await this.getSession(ctx, sessionId);
    this.ensure(session.state === SessionState.OPEN, 'This session is submitted and locked for routine editing', 409, 'SESSION_LOCKED');

    const byId = new Map(session.marks.map((m) => [m.studentId, m]));
    for (const m of incoming) {
      const current = byId.get(m.studentId);
      if (!current) {
        throw new AppError(`Student ${m.studentId} is not on this section roster`, 422, 'STUDENT_NOT_ON_ROSTER');
      }
      if (!ALLOWED.has(m.status)) {
        throw new AppError(`"${m.status}" is not a valid attendance status`, 422, 'INVALID_STATUS', { allowed: [...ALLOWED] });
      }
      current.status = m.status;
      current.note = m.note ?? current.note;
      current.markedBy = ctx.userId || null;
      current.markedAt = nowIso();
    }

    return this.sessions.update(ctx, sessionId, { marks: [...byId.values()] });
  }

  /** True when every rostered student carries exactly one status (submission gate). */
  isComplete(session) {
    return session.marks.every((m) => ALLOWED.has(m.status));
  }

  /**
   * Submit the session: lock it, then compute the day's absences and any newly
   * At-Risk students. Returns the material the workflow action needs to emit
   * events / raise notifications / audit — no side effects are sent from here.
   */
  async submit(ctx, sessionId, config) {
    const session = await this.getSession(ctx, sessionId);
    this.ensure(session.state === SessionState.OPEN, 'This session has already been submitted', 409, 'ALREADY_SUBMITTED');
    if (!this.isComplete(session)) {
      const unmarked = session.marks.filter((m) => !ALLOWED.has(m.status)).map((m) => m.studentName);
      throw new AppError('Every student must be marked before the session can be submitted', 422, 'SESSION_INCOMPLETE', { unmarked });
    }

    const submitted = await this.sessions.update(ctx, sessionId, {
      state: SessionState.SUBMITTED,
      submittedBy: ctx.userId || null,
      submittedAt: nowIso(),
    });

    // Absences without an approved Leave drive Guardian notifications (BR-Notif).
    const absentees = submitted.marks
      .filter((m) => m.status === AttendanceStatus.ABSENT && !m.leaveId)
      .map((m) => ({ studentId: m.studentId, studentName: m.studentName }));

    // At-Risk check (BR-7) — recompute % now the session counts, flag new breaches.
    const threshold = config.atRiskThresholdPercent;
    const minSessions = config.minSessionsForRisk || 1;
    const newlyAtRisk = [];
    for (const m of submitted.marks) {
      // eslint-disable-next-line no-await-in-loop
      const stats = await this.attendanceStats(ctx, m.studentId);
      if (stats.expected < minSessions || stats.percent >= threshold) continue;
      // eslint-disable-next-line no-await-in-loop
      const already = await this.atRisk.openForStudent(ctx, m.studentId);
      if (already) continue;
      // eslint-disable-next-line no-await-in-loop
      const flag = await this.atRisk.create(ctx, {
        studentId: m.studentId,
        studentName: m.studentName,
        grade: submitted.grade,
        section: submitted.section,
        flagType: 'attendance_at_risk',
        percentageAtBreach: stats.percent,
        thresholdInForce: threshold,
        raisedOn: session.date,
        status: 'open',
      });
      newlyAtRisk.push(flag);
    }

    return { session: submitted, absentees, newlyAtRisk };
  }

  /**
   * Attendance Percentage (BR-6): Present or Excused over the number of submitted
   * Sessions the student was expected in, across the current School + Academic Year.
   */
  async attendanceStats(ctx, studentId) {
    const submitted = await this.sessions.listSubmitted(ctx);
    let expected = 0;
    let positive = 0;
    for (const s of submitted) {
      const mark = s.marks.find((m) => m.studentId === studentId);
      if (!mark) continue;
      expected += 1;
      if (POSITIVE_STATUSES.includes(mark.status)) positive += 1;
    }
    const percent = expected === 0 ? 100 : Math.round((positive / expected) * 100);
    return { expected, positive, percent };
  }
}

module.exports = AttendanceService;
