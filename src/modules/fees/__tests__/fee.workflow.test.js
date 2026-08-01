'use strict';

const { buildHarness, contextFor, principalCtx, raiseFresh } = require('./harness');
const { FEE_EVENTS } = require('../events');

describe('Fee Relationship workflow (relationship-first, not collections)', () => {
  let h; let ctx;
  beforeEach(() => { h = buildHarness(); ctx = contextFor(); });

  test('raising fees opens a healthy AWAITING relationship billed to the guardian', async () => {
    const v = await raiseFresh(h, ctx, { studentName: 'New Child', guardianUserId: 'gu-x' });
    expect(v.state).toBe('AWAITING');
    expect(v.outstanding).toBe(45000);
    expect(v.allowedCommands).toEqual(expect.arrayContaining(['SEND_REMINDER', 'START_FOLLOW_UP', 'PROPOSE_CONCESSION', 'RECORD_PAYMENT']));
    const raised = h.events.find((e) => e.name === FEE_EVENTS.FEES_RAISED);
    expect(raised).toBeTruthy();
    const note = h.events.find((e) => e.name === 'NotificationCreated' && e.payload.recipientId === 'gu-x');
    expect(note.payload.templateKey).toBe('fees.raised');
  });

  test('a gentle reminder is a distinct posture and notifies the guardian warmly', async () => {
    const v = await raiseFresh(h, ctx, { guardianUserId: 'gu-r' });
    const after = await h.workflow.send(ctx, v.relationshipId, 'SEND_REMINDER');
    expect(after.state).toBe('REMINDER');
    expect(after.reminderCount).toBe(1);
    const note = h.events.find((e) => e.name === 'NotificationCreated' && e.payload.recipientId === 'gu-r' && e.payload.templateKey === 'fees.reminder');
    expect(note).toBeTruthy();
  });

  test('BR-8: a concession is proposed by the accountant but only the principal applies it', async () => {
    // The Accountant proposes on an open relationship → it moves to the Principal's queue.
    const fresh = await raiseFresh(h, ctx, { guardianUserId: 'gu-c' });
    const proposed = await h.workflow.send(ctx, fresh.relationshipId, 'PROPOSE_CONCESSION', { type: 'waiver', value: 50, note: 'Hardship' });
    expect(proposed.state).toBe('ESCALATED');
    expect(proposed.proposedConcession.type).toBe('waiver');
    const toPrincipal = h.events.find((e) => e.name === 'NotificationCreated' && e.payload.recipientId === 'role:principal' && e.payload.templateKey === 'fees.concession.proposal');
    expect(toPrincipal).toBeTruthy();

    // You cannot approve from a non-escalated state (structural guard — no proposal on the queue).
    const other = await raiseFresh(h, ctx);
    await expect(h.workflow.send(principalCtx(), other.relationshipId, 'APPROVE_CONCESSION', {}))
      .rejects.toMatchObject({ code: 'WORKFLOW_INVALID_TRANSITION' });
  });

  test('principal approves a partial waiver — reduce-only, recorded, still outstanding', async () => {
    const v = await h.workflow.approveConcession(principalCtx(), 'fee-4', { reason: 'Approved hardship waiver' });
    expect(v.state).toBe('CONCESSION');
    expect(v.waiverAmount).toBe(22500);          // 50% of 45,000
    expect(v.outstanding).toBe(22500);
    expect(v.concession.approvedBy).toBe('user-principal');
    const approved = h.events.find((e) => e.name === FEE_EVENTS.CONCESSION_APPROVED);
    expect(approved).toBeTruthy();
  });

  test('a full waiver clears the balance and auto-settles the relationship (healthy again)', async () => {
    const fresh = await raiseFresh(h, ctx);
    await h.workflow.send(ctx, fresh.relationshipId, 'PROPOSE_CONCESSION', { type: 'waiver', value: 100, note: 'Full scholarship' });
    const v = await h.workflow.approveConcession(principalCtx(), fresh.relationshipId, { reason: 'Scholarship' });
    expect(v.state).toBe('SETTLED');
    expect(v.settleReason).toBe('waived');
    expect(v.outstanding).toBe(0);
  });

  test('paying in full auto-settles; overpayment is rejected (no silent advance credit)', async () => {
    const fresh = await raiseFresh(h, ctx, { guardianUserId: 'gu-p' });
    const settled = await h.workflow.recordPayment(ctx, fresh.relationshipId, { amount: 45000, method: 'upi', reference: 'UPI-1' });
    expect(settled.state).toBe('SETTLED');
    expect(settled.settleReason).toBe('paid_in_full');
    const receipt = h.events.find((e) => e.name === 'NotificationCreated' && e.payload.templateKey === 'fees.receipt');
    expect(receipt).toBeTruthy();

    const other = await raiseFresh(h, ctx);
    await expect(h.workflow.recordPayment(ctx, other.relationshipId, { amount: 99999, method: 'cash', reference: 'X' }))
      .rejects.toMatchObject({ code: 'OVERPAYMENT' });
  });

  test('declining a proposed concession returns the family to a follow-up posture', async () => {
    const v = await h.workflow.send(principalCtx(), 'fee-4', 'DECLINE_CONCESSION');
    expect(v.state).toBe('FOLLOW_UP');
    expect(v.proposedConcession).toBeNull();
  });

  test('the accountant worklist returns every relationship with its posture', async () => {
    const { relationships } = await h.workflow.worklist(ctx);
    expect(relationships.length).toBeGreaterThanOrEqual(6);
    const states = relationships.map((r) => r.state);
    expect(states).toEqual(expect.arrayContaining(['AWAITING', 'REMINDER', 'ESCALATED', 'CONCESSION', 'SETTLED']));
  });

  test('a guardian sees only their own relationship (Parent portal)', async () => {
    const guardian = contextFor({ userId: 'user-guardian', role: 'guardian', permissions: [] });
    const { relationships } = await h.workflow.guardianView(guardian);
    expect(relationships).toHaveLength(1);
    expect(relationships[0].studentName).toBe('Aarav Sharma');
  });
});
