'use strict';

const { buildHarness, contextFor, createEnquiry } = require('../../modules/admission/__tests__/harness');
const AttentionRegistry = require('../AttentionRegistry');

/**
 * The attention dashboard is computed entirely in the backend from workflow
 * state. These tests assert that the cards reflect where runs actually sit.
 */
function buildAttention(h) {
  const registry = new AttentionRegistry({});
  registry.register(h.admission.attentionProvider);
  return registry;
}

const card = (result, key) => result.cards.find((c) => c.key === key);

describe('Principal attention dashboard', () => {
  let h; let ctx; let registry;
  beforeEach(() => { h = buildHarness(); ctx = contextFor(); registry = buildAttention(h); });

  test('an empty school needs no attention', async () => {
    const result = await registry.collect(ctx);
    expect(result.actionRequiredTotal).toBe(0);
    expect(card(result, 'admissions_awaiting_decision').count).toBe(0);
    expect(result.sources).toEqual(['admission']);
  });

  test('an application with no assessment required awaits the Principal decision', async () => {
    const { admissionId } = await createEnquiry(h, ctx);
    await h.workflow.send(ctx, admissionId, 'SUBMIT_APPLICATION', { documents: ['photo'] });

    const c = card(await registry.collect(ctx), 'admissions_awaiting_decision');
    expect(c.count).toBe(1);
    expect(c.actionRequired).toBe(true);
    expect(c.items[0]).toMatchObject({ admissionId, grade: '1', state: 'APPLICATION_SUBMITTED' });
    expect(c.items[0].waitingSince).toBeTruthy(); // derived from workflow history
  });

  test('an admission needing an assessment is NOT shown as awaiting decision', async () => {
    const { admissionId } = await createEnquiry(h, ctx, { gradeApplyingFor: '5', firstName: 'Ishaan' });
    await h.workflow.send(ctx, admissionId, 'SUBMIT_APPLICATION', { documents: ['photo'] });

    expect(card(await registry.collect(ctx), 'admissions_awaiting_decision').count).toBe(0);
  });

  test('an issued offer appears as awaiting acceptance with an expiry', async () => {
    const { admissionId } = await createEnquiry(h, ctx);
    await h.workflow.send(ctx, admissionId, 'SUBMIT_APPLICATION', { documents: ['photo'] });
    await h.workflow.send(ctx, admissionId, 'GENERATE_OFFER', {});

    const c = card(await registry.collect(ctx), 'offers_awaiting_acceptance');
    expect(c.count).toBe(1);
    expect(c.items[0].expiresAt).toBeTruthy();
    expect(c.actionRequired).toBe(false); // awaiting the family, not the Principal
  });

  test('an offer close to expiry is escalated to critical', async () => {
    const { admissionId } = await createEnquiry(h, ctx);
    await h.workflow.send(ctx, admissionId, 'SUBMIT_APPLICATION', { documents: ['photo'] });
    await h.workflow.send(ctx, admissionId, 'GENERATE_OFFER', {});
    const offer = await h.admission.repositories.offer.findByAdmission(ctx, admissionId);
    await h.admission.repositories.offer.update(ctx, offer.id, {
      expiresAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(), // tomorrow
    });

    const result = await registry.collect(ctx);
    const c = card(result, 'offers_expiring_soon');
    expect(c.count).toBe(1);
    expect(c.urgency).toBe('critical');
    expect(result.cards[0].key).toBe('offers_expiring_soon'); // sorted most urgent first
  });

  test('a held seat on an unfinished admission is surfaced', async () => {
    const { admissionId } = await createEnquiry(h, ctx);
    await h.workflow.send(ctx, admissionId, 'SUBMIT_APPLICATION', { documents: ['photo'] });
    await h.workflow.send(ctx, admissionId, 'GENERATE_OFFER', {});
    await h.workflow.send(ctx, admissionId, 'ACCEPT_OFFER', { tokenPayment: { amount: 5000, reference: 'T' } });

    const c = card(await registry.collect(ctx), 'seats_held_awaiting_completion');
    expect(c.count).toBe(1);
    expect(c.items[0].awaitingPayment).toBe(true);
    expect(c.note).toMatch(/do not expire/i); // honest about the missing policy
  });

  test('submitted documents appear as pending verification (FD-007)', async () => {
    const { admissionId } = await createEnquiry(h, ctx);
    await h.workflow.send(ctx, admissionId, 'SUBMIT_APPLICATION', { documents: ['birth_certificate'] });

    const c = card(await registry.collect(ctx), 'documents_pending_verification');
    expect(c.count).toBe(1);
    expect(c.items[0].pending).toContain('birth_certificate');
  });

  test('completed admissions are counted from workflow history, not row counts', async () => {
    const { admissionId } = await createEnquiry(h, ctx);
    await h.workflow.send(ctx, admissionId, 'SUBMIT_APPLICATION', { documents: ['photo'] });
    await h.workflow.send(ctx, admissionId, 'GENERATE_OFFER', {});
    await h.workflow.send(ctx, admissionId, 'ACCEPT_OFFER', { tokenPayment: { amount: 5000, reference: 'T' } });
    await h.workflow.send(ctx, admissionId, 'RECEIVE_PAYMENT', { amount: 45000, reference: 'P' });
    await h.workflow.send(ctx, admissionId, 'COMPLETE_ADMISSION', {});

    const result = await registry.collect(ctx);
    expect(result.totals.completedToday).toBe(1);
    expect(result.totals.completedThisMonth).toBe(1);
    // a completed admission no longer demands attention
    expect(card(result, 'admissions_awaiting_decision').count).toBe(0);
    expect(card(result, 'seats_held_awaiting_completion').count).toBe(0);
  });

  test('a refused command is recorded and surfaced as a workflow failure', async () => {
    const { admissionId } = await createEnquiry(h, ctx);
    await expect(h.workflow.send(ctx, admissionId, 'RECEIVE_PAYMENT', { amount: 45000, reference: 'X' }))
      .rejects.toMatchObject({ code: 'WORKFLOW_INVALID_TRANSITION' });

    const c = card(await registry.collect(ctx), 'workflow_failures');
    expect(c.count).toBe(1);
    expect(c.urgency).toBe('critical');
    expect(c.items[0]).toMatchObject({ admissionId, command: 'RECEIVE_PAYMENT', code: 'WORKFLOW_INVALID_TRANSITION' });
  });

  test('recent activity comes from the admission timelines', async () => {
    const { admissionId } = await createEnquiry(h, ctx);
    await h.workflow.send(ctx, admissionId, 'SUBMIT_APPLICATION', { documents: ['photo'] });

    const result = await registry.collect(ctx);
    expect(result.activity.length).toBeGreaterThanOrEqual(2);
    expect(result.activity[0].at >= result.activity[1].at).toBe(true); // newest first
    expect(result.activity[0].source).toBe('admission');
  });

  test('attention is tenant-scoped', async () => {
    const { admissionId } = await createEnquiry(h, ctx);
    await h.workflow.send(ctx, admissionId, 'SUBMIT_APPLICATION', { documents: ['photo'] });

    const other = await registry.collect(contextFor('school-other-0002'));
    expect(other.actionRequiredTotal).toBe(0);
    expect(other.activity).toHaveLength(0);
  });

  test('a failing provider cannot take down the dashboard', async () => {
    registry.register({ source: 'broken', collect: () => { throw new Error('boom'); } });
    const result = await registry.collect(ctx);
    expect(result.sources).toEqual(['admission']); // broken provider dropped
    expect(result.cards.length).toBeGreaterThan(0);
  });
});
