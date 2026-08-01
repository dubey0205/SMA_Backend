'use strict';

const { buildHarness, contextFor } = require('./harness');

const card = (view, key) => view.cards.find((c) => c.key === key);

describe('Student Development attention provider (both halves — support and growth)', () => {
  let h; let ctx;
  beforeEach(() => { h = buildHarness(); ctx = contextFor(); });

  test('surfaces who needs support, whose plan awaits approval, and who to recognise', async () => {
    const view = await h.attentionProvider.collect(ctx, new Date());
    expect(view.source).toBe('development');

    expect(card(view, 'dev_needs_support').count).toBe(1);        // Ishaan (attendance hand-off)
    expect(card(view, 'dev_needs_support').items[0].applicantName).toBe('Ishaan Gupta');
    expect(card(view, 'dev_awaiting_approval').count).toBe(1);    // Ananya — PLAN_PROPOSED
    expect(card(view, 'dev_due_review').count).toBe(1);           // Kabir — ACTIVE, review past
    expect(card(view, 'dev_ready_recognition').count).toBe(1);    // Vivaan — REVIEW, improved
    expect(card(view, 'dev_recognised').count).toBe(1);           // Diya — IMPROVED

    // The positive signal is real and celebratory.
    expect(card(view, 'dev_ready_recognition').items[0].applicantName).toBe('Vivaan Reddy');
    expect(view.activity.some((a) => a.event === 'Growth recognised' && /Diya/.test(a.summary))).toBe(true);
  });

  test('opening a case clears the student from the needs-support hand-off', async () => {
    await h.workflow.openCase(ctx, {
      studentId: 'stu-5a-3', studentName: 'Ishaan Gupta', grade: '5', section: 'A',
      dimension: 'attendance', concern: 'Attendance below threshold', linkedFlagId: 'atrisk-ishaan',
    });
    const view = await h.attentionProvider.collect(ctx, new Date());
    expect(card(view, 'dev_needs_support').count).toBe(0);
  });
});
