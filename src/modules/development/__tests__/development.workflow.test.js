'use strict';

const { buildHarness, contextFor, principalCtx } = require('./harness');
const { DEV_EVENTS } = require('../events');

const openForIshaan = (h, ctx) => h.workflow.openCase(ctx, {
  studentId: 'stu-5a-3', studentName: 'Ishaan Gupta', grade: '5', section: 'A',
  dimension: 'attendance', concern: 'Attendance below threshold', linkedFlagId: 'atrisk-ishaan',
});

describe('Student Development workflow (growth & support; nothing auto-acts)', () => {
  let h; let ctx;
  beforeEach(() => { h = buildHarness(); ctx = contextFor(); });

  test('the Attendance At-Risk hand-off surfaces students who could use support', async () => {
    const { needsSupport } = await h.workflow.worklist(ctx);
    expect(needsSupport.map((n) => n.studentName)).toContain('Ishaan Gupta');
    expect(needsSupport.find((n) => n.studentName === 'Ishaan Gupta').dimension).toBe('attendance');
  });

  test('opening a case consumes the At-Risk flag and offers recommendations (never auto-applied)', async () => {
    const view = await openForIshaan(h, ctx);
    expect(view.state).toBe('IDENTIFIED');
    // Platform PROPOSES; nothing is applied.
    expect(view.recommendations).toEqual(expect.arrayContaining(['parent_discussion', 'attendance_watch']));
    expect(view.plan).toBeNull();

    // The flag is consumed → Ishaan no longer shows as unsupported.
    const { needsSupport } = await h.workflow.worklist(ctx);
    expect(needsSupport.map((n) => n.studentName)).not.toContain('Ishaan Gupta');
  });

  test('the Principal-approval gate is real: a plan cannot go active without approval', async () => {
    const opened = await openForIshaan(h, ctx);
    // Cannot approve before a plan is proposed.
    await expect(h.workflow.send(principalCtx(), opened.caseId, 'APPROVE_PLAN', {}))
      .rejects.toMatchObject({ code: 'WORKFLOW_INVALID_TRANSITION' });

    const proposed = await h.workflow.send(ctx, opened.caseId, 'PROPOSE_PLAN', { type: 'parent_discussion', reviewInDays: 14 });
    expect(proposed.state).toBe('PLAN_PROPOSED');
    expect(h.events.some((e) => e.name === DEV_EVENTS.INTERVENTION_PROPOSED)).toBe(true);
    expect(h.events.some((e) => e.name === 'NotificationCreated' && e.payload.recipientId === 'role:principal' && e.payload.templateKey === 'development.approval')).toBe(true);

    const active = await h.workflow.send(principalCtx(), opened.caseId, 'APPROVE_PLAN', {});
    expect(active.state).toBe('ACTIVE');
    expect(active.approvedBy).toBe('user-principal');
    expect(h.events.some((e) => e.name === 'NotificationCreated' && e.payload.recipientId === 'guardian:stu-5a-3')).toBe(true);
  });

  test('review → recognition captures the positive half and celebrates the student', async () => {
    // dev-3 (Vivaan) is seeded in REVIEW with an "improved" outcome.
    const view = await h.workflow.send(ctx, 'dev-3', 'RECOGNISE_IMPROVEMENT', { note: 'Great progress in reading' });
    expect(view.state).toBe('IMPROVED');
    expect(view.recognition.note).toBe('Great progress in reading');
    expect(h.events.some((e) => e.name === DEV_EVENTS.IMPROVEMENT_RECORDED)).toBe(true);
    const recog = h.events.filter((e) => e.name === 'NotificationCreated' && e.payload.templateKey === 'development.recognition');
    expect(recog.some((e) => e.payload.recipientId === 'guardian:stu-5a-5')).toBe(true);
    expect(recog.some((e) => e.payload.recipientId === 'student:stu-5a-5')).toBe(true);

    const closed = await h.workflow.send(ctx, 'dev-3', 'CLOSE_CASE', { reason: 'resolved' });
    expect(closed.state).toBe('CLOSED');
  });

  test('a recorded observation is qualitative and lands on the growth timeline', async () => {
    await h.workflow.recordObservation(ctx, { studentId: 'stu-5a-1', studentName: 'Aarav Sharma', category: 'participation', note: 'Led a group task well', sentiment: 'strength' });
    const profile = await h.workflow.studentProfile(ctx, 'stu-5a-1');
    expect(profile.strengths.some((s) => /Led a group task/.test(s.note))).toBe(true);
    expect(profile.timeline.some((t) => t.kind === 'recognition')).toBe(true);
  });

  test('a student profile fuses observations, cases and the growth timeline (no scores)', async () => {
    const profile = await h.workflow.studentProfile(ctx, 'stu-5a-5'); // Vivaan
    expect(profile.areasToGrow.length).toBeGreaterThan(0);   // reading comprehension observation
    expect(profile.cases.length).toBeGreaterThan(0);
    expect(profile.timeline.length).toBeGreaterThan(0);
    expect(profile).not.toHaveProperty('score');
  });

  test('tenant isolation: another school sees no development worklist', async () => {
    const { needsSupport, cases } = await h.workflow.worklist(contextFor({ schoolId: 'school-other' }));
    expect(needsSupport).toHaveLength(0);
    expect(cases).toHaveLength(0);
  });
});
