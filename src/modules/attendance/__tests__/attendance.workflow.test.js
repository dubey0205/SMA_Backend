'use strict';

const { buildHarness, contextFor, presentExcept, TODAY } = require('./harness');
const { ATTENDANCE_EVENTS } = require('../events');

describe('Daily Attendance workflow', () => {
  let h; let ctx;
  beforeEach(() => { h = buildHarness(); ctx = contextFor(); });

  test('opens a session with the roster pre-loaded and approved leave marked Excused (BR-4)', async () => {
    const status = await h.workflow.openSession(ctx, { sectionId: 'sec-5a', date: TODAY });
    expect(status.state).toBe('OPEN');
    expect(status.marks).toHaveLength(8);
    expect(status.allowedCommands.sort()).toEqual(['MARK_ATTENDANCE', 'SUBMIT_SESSION']);

    const diya = status.marks.find((m) => m.studentId === 'stu-5a-2');
    expect(diya.status).toBe('excused');   // she has an approved leave today
    expect(diya.leaveId).toBeTruthy();

    const others = status.marks.filter((m) => m.studentId !== 'stu-5a-2');
    expect(others.every((m) => m.status === null)).toBe(true);
  });

  test('opening the same section+day again is idempotent (one register per session)', async () => {
    const a = await h.workflow.openSession(ctx, { sectionId: 'sec-5a', date: TODAY });
    const b = await h.workflow.openSession(ctx, { sectionId: 'sec-5a', date: TODAY });
    expect(b.sessionId).toBe(a.sessionId);
  });

  test('marks, then submits — emits AttendanceSubmitted and notifies the absentee’s guardian', async () => {
    const opened = await h.workflow.openSession(ctx, { sectionId: 'sec-5a', date: TODAY });
    await h.workflow.send(ctx, opened.sessionId, 'MARK_ATTENDANCE', {
      marks: presentExcept(opened, ['stu-5a-3']), // Ishaan absent
    });
    const submitted = await h.workflow.send(ctx, opened.sessionId, 'SUBMIT_SESSION', {});

    expect(submitted.state).toBe('SUBMITTED');
    expect(submitted.allowedCommands).toEqual([]);           // terminal — locked
    expect(submitted.result.tally.present).toBe(6);           // 8 − 1 absent − 1 excused
    expect(submitted.result.tally.absent).toBe(1);
    expect(submitted.result.tally.excused).toBe(1);

    const submittedEvent = h.events.find((e) => e.name === ATTENDANCE_EVENTS.ATTENDANCE_SUBMITTED);
    expect(submittedEvent).toBeTruthy();
    const absentEvent = h.events.find((e) => e.name === ATTENDANCE_EVENTS.STUDENT_MARKED_ABSENT);
    expect(absentEvent.payload.studentId).toBe('stu-5a-3');

    const absenceNote = h.events.find(
      (e) => e.name === 'NotificationCreated' && e.payload.recipientId === 'guardian:stu-5a-3',
    );
    expect(absenceNote).toBeTruthy();
    expect(absenceNote.payload.templateKey).toBe('attendance.absence');
  });

  test('submission is blocked until every student is marked (completeness rule)', async () => {
    const opened = await h.workflow.openSession(ctx, { sectionId: 'sec-6a', date: TODAY }); // 6 students, no leave
    // mark only 5 of 6
    const partial = opened.marks.slice(0, 5).map((m) => ({ studentId: m.studentId, status: 'present' }));
    await h.workflow.send(ctx, opened.sessionId, 'MARK_ATTENDANCE', { marks: partial });

    await expect(h.workflow.send(ctx, opened.sessionId, 'SUBMIT_SESSION', {}))
      .rejects.toMatchObject({ code: 'SESSION_INCOMPLETE' });
  });

  test('rejects an invalid status and a student not on the roster', async () => {
    const opened = await h.workflow.openSession(ctx, { sectionId: 'sec-6a', date: TODAY });
    await expect(h.workflow.send(ctx, opened.sessionId, 'MARK_ATTENDANCE', {
      marks: [{ studentId: opened.marks[0].studentId, status: 'holiday' }],
    })).rejects.toMatchObject({ code: 'INVALID_STATUS' });

    await expect(h.workflow.send(ctx, opened.sessionId, 'MARK_ATTENDANCE', {
      marks: [{ studentId: 'stu-9x-1', status: 'present' }],
    })).rejects.toMatchObject({ code: 'STUDENT_NOT_ON_ROSTER' });
  });

  test('cannot mark a session once submitted (locked for routine editing, BR-9)', async () => {
    const opened = await h.workflow.openSession(ctx, { sectionId: 'sec-5a', date: TODAY });
    await h.workflow.send(ctx, opened.sessionId, 'MARK_ATTENDANCE', { marks: presentExcept(opened, []) });
    await h.workflow.send(ctx, opened.sessionId, 'SUBMIT_SESSION', {});

    // The run is terminal (SUBMITTED) → closed for further routine commands.
    await expect(h.workflow.send(ctx, opened.sessionId, 'MARK_ATTENDANCE', {
      marks: [{ studentId: 'stu-5a-1', status: 'absent' }],
    })).rejects.toMatchObject({ code: 'WORKFLOW_RUN_CLOSED' });
  });

  test('Attendance Percentage counts Present or Excused over expected sessions (BR-6)', async () => {
    // From the seed: Ishaan (stu-5a-3) was absent ~4 of 12 → ~67%, below the 75% threshold.
    const stats = await h.attendanceService.attendanceStats(ctx, 'stu-5a-3');
    expect(stats.expected).toBe(12);
    expect(stats.percent).toBeLessThan(75);

    const present = await h.attendanceService.attendanceStats(ctx, 'stu-5a-1'); // Aarav, always present
    expect(present.percent).toBe(100);
  });

  test('a resubmission does not duplicate a standing At-Risk flag', async () => {
    const before = await h.attendance.repositories.atRisk.listOpen(ctx);
    expect(before).toHaveLength(1); // Ishaan, from the seed

    const opened = await h.workflow.openSession(ctx, { sectionId: 'sec-5a', date: TODAY });
    await h.workflow.send(ctx, opened.sessionId, 'MARK_ATTENDANCE', { marks: presentExcept(opened, ['stu-5a-3']) });
    await h.workflow.send(ctx, opened.sessionId, 'SUBMIT_SESSION', {});

    const after = await h.attendance.repositories.atRisk.listOpen(ctx);
    expect(after).toHaveLength(1); // still just one — not duplicated
  });

  test('tenant isolation: another school sees none of this school’s sections', async () => {
    const other = contextFor({ schoolId: 'school-other' });
    const today = await h.workflow.today(other);
    expect(today.sessions).toHaveLength(0);
  });
});
