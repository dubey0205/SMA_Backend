'use strict';

const { buildHarness, contextFor, presentExcept, TODAY } = require('./harness');

const card = (view, key) => view.cards.find((c) => c.key === key);

describe('Attendance attention provider', () => {
  let h; let ctx;
  beforeEach(() => { h = buildHarness(); ctx = contextFor(); });

  test('surfaces sections whose register is not yet taken today, and standing At-Risk students', async () => {
    const view = await h.attentionProvider.collect(ctx, new Date());
    expect(view.source).toBe('attendance');

    const notTaken = card(view, 'attendance_not_submitted');
    expect(notTaken.count).toBe(2);                 // neither 5-A nor 6-A submitted today
    expect(notTaken.actionRequired).toBe(true);
    expect(notTaken.items.map((i) => i.applicantName).sort())
      .toEqual(['Grade 5 – A', 'Grade 6 – A']);

    const atRisk = card(view, 'attendance_at_risk');
    expect(atRisk.count).toBe(1);                   // Ishaan
    expect(atRisk.actionRequired).toBe(true);
    expect(atRisk.items[0].applicantName).toBe('Ishaan Gupta');
    expect(atRisk.items[0].percent).toBeLessThan(75);

    // Consecutive-absence watch (soft signal) — Kabir, absent the last 3 days,
    // but NOT at-risk overall. A distinct signal from the percentage flag.
    const watch = card(view, 'attendance_watch');
    expect(watch.count).toBe(1);
    expect(watch.items[0].applicantName).toBe('Kabir Nair');
    expect(watch.items[0].consecutive).toBeGreaterThanOrEqual(3);
    expect(atRisk.items.some((i) => i.applicantName === 'Kabir Nair')).toBe(false);
  });

  test('taking a register clears it from the outstanding list and records the absence', async () => {
    const opened = await h.workflow.openSession(ctx, { sectionId: 'sec-5a', date: TODAY });
    await h.workflow.send(ctx, opened.sessionId, 'MARK_ATTENDANCE', { marks: presentExcept(opened, ['stu-5a-3']) });
    await h.workflow.send(ctx, opened.sessionId, 'SUBMIT_SESSION', {});

    const view = await h.attentionProvider.collect(ctx, new Date());
    expect(card(view, 'attendance_not_submitted').count).toBe(1);   // only 6-A remains
    expect(card(view, 'attendance_not_submitted').items[0].applicantName).toBe('Grade 6 – A');

    const absent = card(view, 'attendance_absent_today');
    expect(absent.count).toBe(1);
    expect(absent.items[0].applicantName).toBe('Ishaan Gupta');

    // The submitted register appears in recent activity.
    expect(view.activity.some((a) => a.event === 'Attendance submitted' && /Grade 5/.test(a.summary))).toBe(true);
  });
});
