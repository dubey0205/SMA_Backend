'use strict';

const BaseService = require('../../../shared/service/BaseService');
const { AttendanceStatus, SessionState } = require('../entities');

/**
 * AttendanceAttentionService — the attendance contribution to the attention
 * dashboard. This is the SECOND provider (after admission), so registering it is
 * the whole test of the cross-workflow attention design: no change to the
 * registry, the API, or the frontend — its cards just appear, merged and
 * re-prioritised alongside admission's.
 *
 * Cards are derived from live session state and the standing At-Risk flags, never
 * from ad-hoc tallies. The backend decides urgency; the frontend only renders.
 */
const URGENCY_RANK = { critical: 0, high: 1, normal: 2, info: 3 };

class AttendanceAttentionService extends BaseService {
  constructor({ sessionRepository, sectionRepository, studentRepository, atRiskRepository, config, logger }) {
    super({ logger });
    this.sessions = sessionRepository;
    this.sections = sectionRepository;
    this.students = studentRepository;
    this.atRisk = atRiskRepository;
    this.config = config;
  }

  async collect(ctx, now = new Date()) {
    const settings = this.config.forTenant(ctx) || {};
    const threshold = settings.atRiskThresholdPercent;
    const limit = settings.attention?.recentActivityLimit || 15;
    const today = now.toISOString().slice(0, 10);
    const localTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const pastCutoff = settings.submissionDeadline ? localTime > settings.submissionDeadline : false;

    const [sections, todaySessions, submitted, atRiskFlags] = await Promise.all([
      this.sections.listAll(ctx),
      this.sessions.listForDate(ctx, today),
      this.sessions.listSubmitted(ctx),
      this.atRisk.listOpen(ctx),
    ]);

    const sessionBySection = new Map(todaySessions.map((s) => [s.sectionId, s]));

    // 1. Sections whose register is not yet submitted today.
    const notSubmitted = sections
      .filter((sec) => (sessionBySection.get(sec.id)?.state) !== SessionState.SUBMITTED)
      .map((sec) => {
        const s = sessionBySection.get(sec.id);
        return {
          sectionId: sec.id,
          grade: sec.grade,
          section: sec.section,
          applicantName: `Grade ${sec.grade} – ${sec.section}`,
          state: s ? s.state : 'NOT_STARTED',
        };
      });

    // 2. Students standing At-Risk on attendance (BR-7).
    const atRisk = atRiskFlags
      .map((f) => ({
        studentId: f.studentId,
        applicantName: f.studentName,
        grade: f.grade,
        section: f.section,
        percent: f.percentageAtBreach,
        threshold: f.thresholdInForce,
      }))
      .sort((a, b) => a.percent - b.percent);

    // 2b. Consecutive-absence "watch" (Founder decision, config-driven, soft).
    const watchThreshold = settings.consecutiveAbsenceWatch || 0;
    const byDateDesc = [...submitted].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const watch = [];
    if (watchThreshold > 0) {
      const students = (await this.students.list(ctx, { limit: 10000 })).items;
      for (const st of students) {
        let count = 0;
        for (const s of byDateDesc) {
          const m = s.marks.find((x) => x.studentId === st.id);
          if (!m) continue;
          if (m.status === AttendanceStatus.ABSENT && !m.leaveId) count += 1;
          else break;
        }
        if (count >= watchThreshold) {
          watch.push({ studentId: st.id, applicantName: `${st.firstName} ${st.lastName}`, grade: st.grade, section: st.section, consecutive: count });
        }
      }
      watch.sort((a, b) => b.consecutive - a.consecutive);
    }

    // 3. Absences recorded today (acknowledged — guardians already notified).
    const absentToday = submitted
      .filter((s) => s.date === today)
      .flatMap((s) => s.marks
        .filter((m) => m.status === AttendanceStatus.ABSENT)
        .map((m) => ({ studentId: m.studentId, applicantName: m.studentName, grade: s.grade, section: s.section })));

    // Recent activity — submitted registers, most recent first.
    const tallyOf = (s) => s.marks.reduce((acc, m) => ((acc[m.status] = (acc[m.status] || 0) + 1), acc), {});
    const activity = submitted
      .filter((s) => s.submittedAt)
      .sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)))
      .slice(0, limit)
      .map((s) => {
        const t = tallyOf(s);
        const bits = [`${t[AttendanceStatus.PRESENT] || 0} present`, `${t[AttendanceStatus.ABSENT] || 0} absent`];
        if (t[AttendanceStatus.LATE]) bits.push(`${t[AttendanceStatus.LATE]} late`);
        if (t[AttendanceStatus.EXCUSED]) bits.push(`${t[AttendanceStatus.EXCUSED]} excused`);
        return {
          at: s.submittedAt,
          event: 'Attendance submitted',
          summary: `Grade ${s.grade} – ${s.section}: ${bits.join(', ')}.`,
          applicantName: null,
        };
      });

    const cards = [
      {
        key: 'attendance_not_submitted',
        title: 'Attendance not taken',
        urgency: notSubmitted.length ? (pastCutoff ? 'critical' : 'high') : 'info',
        actionRequired: notSubmitted.length > 0,
        count: notSubmitted.length,
        items: notSubmitted,
        action: pastCutoff ? 'Overdue — take the register now' : 'Take the register before the cut-off',
        emptyMessage: 'Every section has submitted attendance today.',
      },
      {
        key: 'attendance_at_risk',
        title: 'Students at risk (attendance)',
        urgency: atRisk.length ? 'high' : 'info',
        actionRequired: atRisk.length > 0,
        count: atRisk.length,
        items: atRisk,
        action: 'Review and consider an intervention',
        emptyMessage: 'No students are below the attendance threshold.',
        note: threshold ? `School threshold: ${threshold}% present or excused.` : undefined,
      },
      {
        key: 'attendance_watch',
        title: 'Attendance watch — repeated absence',
        urgency: watch.length ? 'high' : 'info',
        actionRequired: watch.length > 0,
        count: watch.length,
        items: watch,
        action: 'Check in — consider a Student Intervention',
        emptyMessage: 'No students have consecutive unexplained absences.',
        note: watchThreshold ? `Watch signal after ${watchThreshold} consecutive absences — the platform proposes, you decide.` : undefined,
      },
      {
        key: 'attendance_absent_today',
        title: 'Absent today',
        urgency: 'info',
        actionRequired: false,
        count: absentToday.length,
        items: absentToday,
        action: 'Acknowledged — guardians have been notified',
        emptyMessage: 'No absences recorded today.',
      },
    ];

    cards.sort((a, b) =>
      URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] ||
      Number(b.actionRequired) - Number(a.actionRequired) ||
      b.count - a.count);

    return {
      source: 'attendance',
      cards,
      activity,
      totals: { sectionsOutstanding: notSubmitted.length, studentsAtRisk: atRisk.length, studentsWatched: watch.length },
    };
  }
}

module.exports = AttendanceAttentionService;
