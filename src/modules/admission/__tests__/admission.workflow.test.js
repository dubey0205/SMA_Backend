'use strict';

const { buildHarness, contextFor, createEnquiry } = require('./harness');
const { ADMISSION_EVENTS } = require('../events');
const { AdmissionState } = require('../entities');

/** Convenience: run an admission from enquiry to a chosen stop. */
async function driveToOffer(h, ctx, over = {}) {
  const { admissionId } = await createEnquiry(h, ctx, over);
  await h.workflow.send(ctx, admissionId, 'SUBMIT_APPLICATION', { documents: ['birth_certificate', 'photo'] });
  await h.workflow.send(ctx, admissionId, 'GENERATE_OFFER', {});
  return admissionId;
}

describe('Student Admission workflow', () => {
  let h; let ctx;
  beforeEach(() => { h = buildHarness(); ctx = contextFor(); });

  // ── HAPPY PATH ───────────────────────────────────────────────────────────
  describe('happy path', () => {
    test('converts an applicant into a student, ready for first day', async () => {
      const admissionId = await driveToOffer(h, ctx);

      const accept = await h.workflow.send(ctx, admissionId, 'ACCEPT_OFFER', {
        tokenPayment: { amount: 5000, reference: 'TOKEN-1' },
      });
      expect(accept.run.state).toBe(AdmissionState.OFFER_ACCEPTED);
      expect(accept.result.seatReservationId).toBeTruthy();

      await h.workflow.send(ctx, admissionId, 'RECEIVE_PAYMENT', { amount: 45000, reference: 'PAY-1' });
      const done = await h.workflow.send(ctx, admissionId, 'COMPLETE_ADMISSION', {});

      expect(done.run.state).toBe(AdmissionState.COMPLETED);
      expect(done.run.runStatus).toBe('completed');
      expect(done.result.firstDayReady).toBe(true);
      expect(done.result.admissionNumber).toMatch(/^ADM-/);
      expect(done.result.classAllocation).toEqual({ grade: '1', section: expect.any(String) });
      expect(done.result.guardianUserId).toBeTruthy();
    });

    test('a Student does not exist before the admission completes', async () => {
      const admissionId = await driveToOffer(h, ctx);
      const students = () => h.admission.repositories.student.list(ctx, {});

      expect((await students()).total).toBe(0); // offered, but no student yet
      await h.workflow.send(ctx, admissionId, 'ACCEPT_OFFER', { tokenPayment: { amount: 5000, reference: 'T' } });
      expect((await students()).total).toBe(0); // seat reserved, still no student
      await h.workflow.send(ctx, admissionId, 'RECEIVE_PAYMENT', { amount: 45000, reference: 'P' });
      expect((await students()).total).toBe(0); // paid, still no student

      await h.workflow.send(ctx, admissionId, 'COMPLETE_ADMISSION', {});
      expect((await students()).total).toBe(1); // only now
    });

    test('emits the approved events and creates a timeline (FD-008)', async () => {
      const admissionId = await driveToOffer(h, ctx);
      await h.workflow.send(ctx, admissionId, 'ACCEPT_OFFER', { tokenPayment: { amount: 5000, reference: 'T' } });
      await h.workflow.send(ctx, admissionId, 'RECEIVE_PAYMENT', { amount: 45000, reference: 'P' });
      await h.workflow.send(ctx, admissionId, 'COMPLETE_ADMISSION', {});

      const emitted = h.events.map((e) => e.name);
      for (const expected of [
        ADMISSION_EVENTS.APPLICANT_CREATED, ADMISSION_EVENTS.APPLICATION_SUBMITTED,
        ADMISSION_EVENTS.OFFER_GENERATED, ADMISSION_EVENTS.OFFER_ACCEPTED,
        ADMISSION_EVENTS.SEAT_RESERVED, ADMISSION_EVENTS.PAYMENT_RECEIVED,
        ADMISSION_EVENTS.STUDENT_CREATED, ADMISSION_EVENTS.GUARDIAN_ACCOUNT_CREATED,
        ADMISSION_EVENTS.ADMISSION_COMPLETED,
      ]) expect(emitted).toContain(expected);

      const timeline = await h.workflow.timeline(ctx, admissionId);
      expect(timeline.entries.length).toBeGreaterThanOrEqual(6);
      expect(timeline.entries[0].event).toBe(ADMISSION_EVENTS.APPLICANT_CREATED);
    });

    test('notifications are raised as events only, never sent', async () => {
      const admissionId = await driveToOffer(h, ctx);
      await h.workflow.send(ctx, admissionId, 'ACCEPT_OFFER', { tokenPayment: { amount: 5000, reference: 'T' } });
      await h.workflow.send(ctx, admissionId, 'RECEIVE_PAYMENT', { amount: 45000, reference: 'P' });
      await h.workflow.send(ctx, admissionId, 'COMPLETE_ADMISSION', {});

      const keys = h.events.filter((e) => e.name === 'NotificationCreated').map((e) => e.payload.templateKey);
      expect(keys).toEqual(expect.arrayContaining([
        'admission.offer', 'admission.payment.confirmation',
        'admission.confirmation', 'admission.guardian.credentials', 'admission.first_day',
      ]));
    });

    test('audit is recorded and is separate from the timeline', async () => {
      const admissionId = await driveToOffer(h, ctx);
      const auditRows = [...h.store.collection('audit_log').values()];
      expect(auditRows.some((r) => r.action === 'admission.enquiry.created')).toBe(true);
      expect(auditRows.some((r) => r.action === 'admission.offer.generated')).toBe(true);

      const timeline = await h.workflow.timeline(ctx, admissionId);
      expect(timeline.entries.some((e) => e.summary)).toBe(true);
      expect(auditRows[0]).not.toHaveProperty('entries'); // distinct shapes
    });
  });

  // ── ASSESSMENT (FD-004: configuration, not code) ─────────────────────────
  describe('assessment', () => {
    test('grade requiring assessment cannot skip to an offer', async () => {
      const { admissionId } = await createEnquiry(h, ctx, { gradeApplyingFor: '5', firstName: 'Ishaan' });
      await h.workflow.send(ctx, admissionId, 'SUBMIT_APPLICATION', { documents: ['photo'] });
      await expect(h.workflow.send(ctx, admissionId, 'GENERATE_OFFER', {}))
        .rejects.toMatchObject({ code: 'ASSESSMENT_REQUIRED' });
    });

    test('assessment path reaches an offer', async () => {
      const { admissionId } = await createEnquiry(h, ctx, { gradeApplyingFor: '5', firstName: 'Ishaan' });
      await h.workflow.send(ctx, admissionId, 'SUBMIT_APPLICATION', { documents: ['photo'] });
      await h.workflow.send(ctx, admissionId, 'SCHEDULE_ASSESSMENT', { scheduledAt: '2026-08-01T09:00:00.000Z' });
      await h.workflow.send(ctx, admissionId, 'EVALUATE_ASSESSMENT', { outcome: 'recommended', score: 82 });
      const offered = await h.workflow.send(ctx, admissionId, 'GENERATE_OFFER', {});
      expect(offered.run.state).toBe(AdmissionState.OFFERED);
    });
  });

  // ── SEAT RESERVATION (FD-003) ────────────────────────────────────────────
  describe('seat reservation', () => {
    test('an offer alone reserves no seat; acceptance does', async () => {
      const admissionId = await driveToOffer(h, ctx);
      expect(await h.admission.repositories.seat.countReserved(ctx, '1')).toBe(0);
      await h.workflow.send(ctx, admissionId, 'ACCEPT_OFFER', { tokenPayment: { amount: 5000, reference: 'T' } });
      expect(await h.admission.repositories.seat.countReserved(ctx, '1')).toBe(1);
    });

    test('acceptance is refused when the grade is full (capacity is configuration)', async () => {
      // grade '5' is configured with 2 seats
      const ids = [];
      for (const name of ['A', 'B', 'C']) {
        const { admissionId } = await createEnquiry(h, ctx, { gradeApplyingFor: '5', firstName: name });
        await h.workflow.send(ctx, admissionId, 'SUBMIT_APPLICATION', { documents: ['photo'] });
        await h.workflow.send(ctx, admissionId, 'SCHEDULE_ASSESSMENT', { scheduledAt: '2026-08-01T09:00:00.000Z' });
        await h.workflow.send(ctx, admissionId, 'EVALUATE_ASSESSMENT', { outcome: 'recommended' });
        await h.workflow.send(ctx, admissionId, 'GENERATE_OFFER', {});
        ids.push(admissionId);
      }
      await h.workflow.send(ctx, ids[0], 'ACCEPT_OFFER', { tokenPayment: { amount: 5000, reference: 'T1' } });
      await h.workflow.send(ctx, ids[1], 'ACCEPT_OFFER', { tokenPayment: { amount: 5000, reference: 'T2' } });

      await expect(h.workflow.send(ctx, ids[2], 'ACCEPT_OFFER', { tokenPayment: { amount: 5000, reference: 'T3' } }))
        .rejects.toMatchObject({ code: 'SEAT_UNAVAILABLE', statusCode: 409 });
    });

    test('token payment is required to accept when configured (FD-003)', async () => {
      const admissionId = await driveToOffer(h, ctx);
      await expect(h.workflow.send(ctx, admissionId, 'ACCEPT_OFFER', {}))
        .rejects.toMatchObject({ code: 'TOKEN_PAYMENT_REQUIRED' });
    });
  });

  // ── DUPLICATES ───────────────────────────────────────────────────────────
  describe('duplicates', () => {
    test('duplicate applicant is rejected', async () => {
      await createEnquiry(h, ctx);
      await expect(createEnquiry(h, ctx)).rejects.toMatchObject({ code: 'DUPLICATE_APPLICANT', statusCode: 409 });
    });

    test('duplicate admission is rejected', async () => {
      const admissionId = await driveToOffer(h, ctx);
      await h.workflow.send(ctx, admissionId, 'ACCEPT_OFFER', { tokenPayment: { amount: 5000, reference: 'T' } });
      await h.workflow.send(ctx, admissionId, 'RECEIVE_PAYMENT', { amount: 45000, reference: 'P' });
      await h.workflow.send(ctx, admissionId, 'COMPLETE_ADMISSION', {});

      // via the workflow: the run is closed
      await expect(h.workflow.send(ctx, admissionId, 'COMPLETE_ADMISSION', {}))
        .rejects.toMatchObject({ code: 'WORKFLOW_RUN_CLOSED' });

      // via the service: a second conversion is refused outright
      const config = require('../admission.config').DEMO_ADMISSION_CONFIG;
      await expect(h.admission.services.admissionService.completeAdmission(ctx, admissionId, config))
        .rejects.toMatchObject({ code: 'DUPLICATE_ADMISSION' });
    });
  });

  // ── PAYMENT FAILURE ──────────────────────────────────────────────────────
  test('payment with the wrong amount is rejected', async () => {
    const admissionId = await driveToOffer(h, ctx);
    await h.workflow.send(ctx, admissionId, 'ACCEPT_OFFER', { tokenPayment: { amount: 5000, reference: 'T' } });
    await expect(h.workflow.send(ctx, admissionId, 'RECEIVE_PAYMENT', { amount: 1000, reference: 'P' }))
      .rejects.toMatchObject({ code: 'PAYMENT_AMOUNT_MISMATCH', statusCode: 422 });
  });

  // ── OFFER EXPIRY ─────────────────────────────────────────────────────────
  test('an expired offer cannot be accepted', async () => {
    const admissionId = await driveToOffer(h, ctx);
    const offer = await h.admission.repositories.offer.findByAdmission(ctx, admissionId);
    await h.admission.repositories.offer.update(ctx, offer.id, { expiresAt: '2020-01-01T00:00:00.000Z' });

    await expect(h.workflow.send(ctx, admissionId, 'ACCEPT_OFFER', { tokenPayment: { amount: 5000, reference: 'T' } }))
      .rejects.toMatchObject({ code: 'OFFER_EXPIRED', statusCode: 409 });
  });

  // ── SEQUENCE ENFORCEMENT (this is a workflow, not CRUD) ──────────────────
  describe('the workflow enforces the journey order', () => {
    test('payment cannot precede offer acceptance', async () => {
      const admissionId = await driveToOffer(h, ctx);
      await expect(h.workflow.send(ctx, admissionId, 'RECEIVE_PAYMENT', { amount: 45000, reference: 'P' }))
        .rejects.toMatchObject({ code: 'WORKFLOW_INVALID_TRANSITION' });
    });

    test('an admission cannot complete before payment', async () => {
      const admissionId = await driveToOffer(h, ctx);
      await h.workflow.send(ctx, admissionId, 'ACCEPT_OFFER', { tokenPayment: { amount: 5000, reference: 'T' } });
      await expect(h.workflow.send(ctx, admissionId, 'COMPLETE_ADMISSION', {}))
        .rejects.toMatchObject({ code: 'WORKFLOW_INVALID_TRANSITION' });
    });

    test('status reports the allowed next commands', async () => {
      const admissionId = await driveToOffer(h, ctx);
      const status = await h.workflow.status(ctx, admissionId);
      expect(status.state).toBe(AdmissionState.OFFERED);
      expect(status.allowedCommands).toEqual(expect.arrayContaining(['ACCEPT_OFFER', 'EXPIRE_OFFER']));
    });
  });

  // ── CROSS-TENANT ISOLATION ───────────────────────────────────────────────
  describe('cross-tenant isolation', () => {
    test('another school cannot see or advance this admission', async () => {
      const admissionId = await driveToOffer(h, ctx);
      const otherCtx = contextFor('school-other-0002');

      await expect(h.workflow.send(otherCtx, admissionId, 'ACCEPT_OFFER', { tokenPayment: { amount: 5000, reference: 'T' } }))
        .rejects.toMatchObject({ statusCode: 404 });
      await expect(h.workflow.timeline(otherCtx, admissionId)).rejects.toMatchObject({ statusCode: 404 });
      expect((await h.admission.repositories.applicant.list(otherCtx, {})).total).toBe(0);
    });

    test('the same child may apply in a different school', async () => {
      await createEnquiry(h, ctx);
      const otherCtx = contextFor('school-other-0002');
      // no duplicate error across tenants — but that school has no admission config
      await expect(createEnquiry(h, otherCtx)).rejects.toMatchObject({ code: 'ADMISSION_NOT_CONFIGURED' });
    });
  });

  // ── VALIDATION FAILURES ──────────────────────────────────────────────────
  describe('validation failures', () => {
    const dtos = require('../dto/AdmissionDtos');

    test('missing required enquiry fields are rejected with field detail', () => {
      try {
        dtos.parseCreateEnquiryDto({ firstName: 'A' });
        throw new Error('should have thrown');
      } catch (err) {
        expect(err.statusCode).toBe(422);
        expect(err.code).toBe('VALIDATION_ERROR');
        expect(Object.keys(err.details)).toEqual(expect.arrayContaining(['lastName', 'dateOfBirth', 'gradeApplyingFor', 'guardianEmail']));
      }
    });

    test('an invalid guardian relationship is rejected (FD-001 values)', () => {
      expect(() => dtos.parseCreateEnquiryDto({
        firstName: 'A', lastName: 'B', dateOfBirth: '2019-01-01', gradeApplyingFor: '1',
        guardianFirstName: 'G', guardianLastName: 'H', guardianEmail: 'g@x.com',
        guardianRelationship: 'uncle',
      })).toThrow(/Validation failed/);
    });

    test('a malformed payment payload is rejected', () => {
      expect(() => dtos.parseReceivePaymentDto({ amount: 'lots', reference: 'P' })).toThrow(/Validation failed/);
    });
  });
});
