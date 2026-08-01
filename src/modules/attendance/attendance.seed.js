'use strict';

const { newBaseEntity } = require('../../domain/entities/BaseEntity');
const { systemContext } = require('../../shared/context/RequestContext');
const { DEMO_SCHOOL_ID, DEMO_CAMPUS_ID, DEMO_ACADEMIC_YEAR_ID } = require('../../shared/constants');

/**
 * Seed the attendance reference data so the mock-first platform has real classes
 * to take attendance for (no database). Two sections assigned to the demo
 * Teacher, an Indian roster, one approved Leave (so the Excused pre-fill is
 * demonstrable), and enough prior submitted registers that one student already
 * sits below the School's 75% threshold — mirroring the doc's own worked example.
 *
 * @param {import('../../database/InMemoryStore').InMemoryStore} store
 */
function seedAttendance(store) {
  const ctx = systemContext(DEMO_SCHOOL_ID, { campusId: DEMO_CAMPUS_ID, academicYearId: DEMO_ACADEMIC_YEAR_ID });
  const NOW = '2026-01-01T00:00:00.000Z';
  const base = (id, over) => ({ ...newBaseEntity(ctx, { id, now: NOW }), ...over });

  // ── Sections (assigned to the demo Teacher) ────────────────────────────────
  store.seed('sections', [
    base('sec-5a', { grade: '5', section: 'A', teacherUserId: 'user-teacher' }),
    base('sec-6a', { grade: '6', section: 'A', teacherUserId: 'user-teacher' }),
  ]);

  // ── Rosters ────────────────────────────────────────────────────────────────
  const roster5 = [
    ['stu-5a-1', 'Aarav', 'Sharma'],
    ['stu-5a-2', 'Diya', 'Menon'],
    ['stu-5a-3', 'Ishaan', 'Gupta'],
    ['stu-5a-4', 'Ananya', 'Iyer'],
    ['stu-5a-5', 'Vivaan', 'Reddy'],
    ['stu-5a-6', 'Saanvi', 'Patel'],
    ['stu-5a-7', 'Kabir', 'Nair'],
    ['stu-5a-8', 'Myra', 'Shah'],
  ];
  const roster6 = [
    ['stu-6a-1', 'Advait', 'Kulkarni'],
    ['stu-6a-2', 'Anika', 'Rao'],
    ['stu-6a-3', 'Reyansh', 'Verma'],
    ['stu-6a-4', 'Kiara', 'Joshi'],
    ['stu-6a-5', 'Aditya', 'Rao'],
    ['stu-6a-6', 'Riya', 'Deshmukh'],
  ];
  const mkStudents = (rows, sectionId, grade) =>
    rows.map(([id, firstName, lastName], i) =>
      base(id, { firstName, lastName, grade, section: 'A', sectionId, rollNo: i + 1, enrollmentStatus: 'active' }));

  store.seed('students', [
    ...mkStudents(roster5, 'sec-5a', '5'),
    ...mkStudents(roster6, 'sec-6a', '6'),
  ]);

  // ── Today: an approved Leave for Diya (→ pre-marked Excused) ────────────────
  const today = new Date().toISOString().slice(0, 10);
  store.seed('leaves', [
    base('leave-diya', { studentId: 'stu-5a-2', fromDate: today, toDate: today, status: 'approved', reason: 'Family wedding' }),
  ]);

  // ── Prior submitted registers for 5-A (Ishaan absent enough to be At-Risk) ──
  const sessions = [];
  for (let i = 1; i <= 12; i += 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const date = d.toISOString().slice(0, 10);
    const marks = roster5.map(([id, firstName, lastName], idx) => {
      // Ishaan (roll 3): absent ~1/3 of days → ~67%, below 75% → At-Risk.
      // Kabir (roll 7): absent the three most recent days → a consecutive-absence
      // watch, but ~75% overall so NOT At-Risk — a distinct, softer signal.
      let status = 'present';
      if (id === 'stu-5a-3' && i % 3 === 0) status = 'absent';
      if (id === 'stu-5a-7' && i <= 3) status = 'absent';
      return {
        studentId: id,
        studentName: `${firstName} ${lastName}`,
        rollNo: idx + 1,
        status,
        leaveId: null,
        note: null,
        markedBy: 'user-teacher',
        markedAt: `${date}T09:30:00.000Z`,
      };
    });
    sessions.push(base(`sess-5a-${i}`, {
      sectionId: 'sec-5a', grade: '5', section: 'A',
      date, sessionKey: 'morning', sessionLabel: 'Morning roll-call',
      state: 'SUBMITTED', marks, submittedBy: 'user-teacher', submittedAt: `${date}T09:35:00.000Z`,
    }));
  }
  store.seed('attendance_sessions', sessions);

  // ── Ishaan's standing At-Risk flag (67% vs 75% threshold in force) ─────────
  store.seed('attendance_at_risk_flags', [
    base('atrisk-ishaan', {
      studentId: 'stu-5a-3', studentName: 'Ishaan Gupta', grade: '5', section: 'A',
      flagType: 'attendance_at_risk', percentageAtBreach: 67, thresholdInForce: 75,
      raisedOn: today, status: 'open',
    }),
  ]);
}

module.exports = { seedAttendance };
