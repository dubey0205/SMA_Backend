'use strict';

const request = require('supertest');
const { createApp } = require('../../../app');
const { seedAll } = require('../../../container');
const { DEMO_SCHOOL_ID } = require('../../../shared/constants');

/**
 * HTTP-level tests: the workflow driven entirely through the versioned API,
 * plus the access-control and tenant guards.
 */
let app;
const TENANT = { 'x-school-id': DEMO_SCHOOL_ID };

async function login(email) {
  const res = await request(app).post('/api/v1/auth/login').set(TENANT).send({ email, password: 'password' });
  return res.body.data.token;
}

const enquiryBody = (over = {}) => ({
  firstName: 'Diya', lastName: 'Nair', dateOfBirth: '2019-06-02', gradeApplyingFor: '1',
  guardianFirstName: 'Anita', guardianLastName: 'Nair', guardianEmail: 'anita.nair@example.com',
  guardianPhone: '9000000022', guardianRelationship: 'mother', ...over,
});

beforeAll(() => { seedAll(); app = createApp().app; });

describe('Admission API (workflow-oriented)', () => {
  test('health reports the workflow engine as active', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.data.workflowEngine).toBe('active');
    expect(res.body.data.workflows).toEqual([{ id: 'student-admission', version: 1 }]);
  });

  test('full journey over HTTP: enquiry → offer → acceptance → payment → completion', async () => {
    const adminToken = await login('admin@school.com');
    const auth = { ...TENANT, Authorization: `Bearer ${adminToken}` };

    const created = await request(app).post('/api/v1/admission/enquiries').set(TENANT).send(enquiryBody());
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ success: true, data: { state: 'ENQUIRY' } });
    const { admissionId } = created.body.data;

    const applied = await request(app)
      .post(`/api/v1/admission/${admissionId}/application`).set(TENANT)
      .send({ documents: ['birth_certificate', 'photo'] });
    expect(applied.status).toBe(200);

    const offered = await request(app).post(`/api/v1/admission/${admissionId}/offer`).set(auth).send({});
    expect(offered.status).toBe(201);
    expect(offered.body.data.state).toBe('OFFERED');

    const accepted = await request(app)
      .post(`/api/v1/admission/${admissionId}/offer/accept`).set(TENANT)
      .send({ tokenPayment: { amount: 5000, reference: 'TOKEN-API' } });
    expect(accepted.status).toBe(200);
    expect(accepted.body.data.seatReservationId).toBeTruthy();

    const paid = await request(app)
      .post(`/api/v1/admission/${admissionId}/payment`).set(auth)
      .send({ amount: 45000, reference: 'PAY-API' });
    expect(paid.status).toBe(200);

    const completed = await request(app).post(`/api/v1/admission/${admissionId}/complete`).set(auth).send({});
    expect(completed.status).toBe(200);
    expect(completed.body.data).toMatchObject({ state: 'COMPLETED', firstDayReady: true });
    expect(completed.body.data.admissionNumber).toMatch(/^ADM-/);

    const timeline = await request(app).get(`/api/v1/admission/${admissionId}/timeline`).set(auth);
    expect(timeline.status).toBe(200);
    expect(timeline.body.data.entries.length).toBeGreaterThanOrEqual(6);

    // Every response uses the standard envelope.
    expect(Object.keys(completed.body)).toEqual(expect.arrayContaining(['success', 'message', 'data', 'meta']));
  });

  // ── UNAUTHORIZED ACCESS ──────────────────────────────────────────────────
  describe('unauthorized access', () => {
    let admissionId;
    beforeAll(async () => {
      const res = await request(app).post('/api/v1/admission/enquiries').set(TENANT)
        .send(enquiryBody({ firstName: 'Kabir', guardianEmail: 'kabir.g@example.com' }));
      admissionId = res.body.data.admissionId;
    });

    test('a staff step without a token is rejected (401)', async () => {
      const res = await request(app).post(`/api/v1/admission/${admissionId}/offer`).set(TENANT).send({});
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    test('a teacher may not generate an offer (403)', async () => {
      const token = await login('teacher@school.com');
      const res = await request(app)
        .post(`/api/v1/admission/${admissionId}/offer`)
        .set({ ...TENANT, Authorization: `Bearer ${token}` }).send({});
      expect(res.status).toBe(403);
      expect(res.body.meta.required).toBe('decide_admission');
    });

    test('a teacher may not read the admission timeline (403)', async () => {
      const token = await login('teacher@school.com');
      const res = await request(app)
        .get(`/api/v1/admission/${admissionId}/timeline`)
        .set({ ...TENANT, Authorization: `Bearer ${token}` });
      expect(res.status).toBe(403);
    });
  });

  // ── TENANT GUARD ─────────────────────────────────────────────────────────
  test('a request without a school context is rejected (400)', async () => {
    const res = await request(app).post('/api/v1/admission/enquiries').send(enquiryBody());
    expect(res.status).toBe(400);
    expect(res.body.meta.code).toBe('MISSING_TENANT');
  });

  // ── VALIDATION ───────────────────────────────────────────────────────────
  test('an invalid enquiry is rejected with per-field detail (422)', async () => {
    const res = await request(app).post('/api/v1/admission/enquiries').set(TENANT).send({ firstName: 'OnlyName' });
    expect(res.status).toBe(422);
    expect(res.body.meta.code).toBe('VALIDATION_ERROR');
    expect(res.body.meta.details).toHaveProperty('guardianEmail');
  });

  // ── OUT-OF-ORDER COMMAND ─────────────────────────────────────────────────
  test('an out-of-order command is rejected by the workflow (409)', async () => {
    const adminToken = await login('admin@school.com');
    const created = await request(app).post('/api/v1/admission/enquiries').set(TENANT)
      .send(enquiryBody({ firstName: 'Meera', guardianEmail: 'meera.g@example.com' }));
    const { admissionId } = created.body.data;

    const res = await request(app)
      .post(`/api/v1/admission/${admissionId}/payment`)
      .set({ ...TENANT, Authorization: `Bearer ${adminToken}` })
      .send({ amount: 45000, reference: 'EARLY' });

    expect(res.status).toBe(409);
    expect(res.body.meta.code).toBe('WORKFLOW_INVALID_TRANSITION');
  });
});
