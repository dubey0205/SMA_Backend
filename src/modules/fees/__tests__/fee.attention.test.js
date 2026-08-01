'use strict';

const { buildHarness, contextFor, principalCtx } = require('./harness');

const card = (view, key) => view.cards.find((c) => c.key === key);

describe('Fee attention provider (posture-routed, not one flat overdue list)', () => {
  let h; let ctx;
  beforeEach(() => { h = buildHarness(); ctx = contextFor(); });

  test('routes each family to the posture it needs', async () => {
    const view = await h.attentionProvider.collect(ctx, new Date());
    expect(view.source).toBe('fees');

    expect(card(view, 'fee_decisions').count).toBe(1);       // Vivaan — escalated w/ proposal
    expect(card(view, 'fee_decisions').items[0].applicantName).toBe('Vivaan Reddy');
    expect(card(view, 'fee_decisions').items[0].note).toMatch(/waiver proposed/);

    expect(card(view, 'fee_follow_ups').count).toBe(1);       // Advait — reminder gone quiet
    expect(card(view, 'fee_follow_ups').items[0].applicantName).toBe('Advait Kulkarni');

    expect(card(view, 'fee_reminders_due').count).toBe(1);    // Ananya — overdue, no reminder
    expect(card(view, 'fee_reminders_due').items[0].applicantName).toBe('Ananya Iyer');

    expect(card(view, 'fee_in_concession').count).toBe(1);    // Kabir — installment plan
    expect(card(view, 'fee_settled').summary.total).toBe(1);  // Diya — paid in full

    expect(view.totals.outstanding).toBeGreaterThan(0);
    expect(view.activity.some((a) => a.event === 'Fees settled' && /Diya/.test(a.summary))).toBe(true);
  });

  test('approving the escalated concession clears it from the Principal’s decisions', async () => {
    await h.workflow.approveConcession(principalCtx(), 'fee-4', { reason: 'Approved' });
    const view = await h.attentionProvider.collect(ctx, new Date());
    expect(card(view, 'fee_decisions').count).toBe(0);
    expect(card(view, 'fee_in_concession').count).toBe(2);    // Kabir + Vivaan now
  });
});
