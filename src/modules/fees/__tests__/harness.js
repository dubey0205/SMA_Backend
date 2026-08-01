'use strict';

const { InMemoryStore } = require('../../../database/InMemoryStore');
const { EventBus } = require('../../../events/EventBus');
const { logger } = require('../../../shared/logging/logger');
const AuditService = require('../../../audit/AuditService');
const NotificationService = require('../../../notifications/NotificationService');
const { buildIdentity } = require('../../../identity');
const { seedIdentity } = require('../../../identity/identity.seed');
const { seedFees } = require('../fee.seed');
const { buildFees } = require('../index');
const { DEMO_SCHOOL_ID, DEMO_CAMPUS_ID, DEMO_ACADEMIC_YEAR_ID } = require('../../../shared/constants');

const TODAY = new Date().toISOString().slice(0, 10);

function contextFor(over = {}) {
  return {
    schoolId: DEMO_SCHOOL_ID,
    campusId: DEMO_CAMPUS_ID,
    academicYearId: DEMO_ACADEMIC_YEAR_ID,
    userId: 'user-accountant',
    role: 'accountant',
    permissions: ['manage_fees', 'view_fees'],
    workflowRunId: null,
    requestId: 'test',
    ...over,
  };
}

/** A Principal context — the only role that may APPROVE a concession (BR-8). */
const principalCtx = (over = {}) => contextFor({ userId: 'user-principal', role: 'principal', permissions: ['approve_concession', 'view_fees'], ...over });

function buildHarness() {
  const store = new InMemoryStore();
  const eventBus = new EventBus();
  const quiet = logger.child({ test: true });

  const audit = new AuditService(store).attachToBus(eventBus);
  const notifications = new NotificationService(eventBus);

  seedIdentity(store);
  seedFees(store);
  const identity = buildIdentity({ store, logger: quiet });

  const fees = buildFees({
    store, logger: quiet, eventBus, audit, notifications,
    requireAuth: (req, res, next) => next(),
    authorizationService: identity.authorizationService,
  });

  const events = [];
  const names = require('../events').FEE_EVENTS;
  Object.values(names).forEach((n) => eventBus.subscribe(n, (e) => events.push(e)));
  eventBus.subscribe('NotificationCreated', (e) => events.push(e));

  return { store, eventBus, events, fees, workflow: fees.services.workflow, attentionProvider: fees.attentionProvider };
}

let freshCounter = 0;

/** Raise a fresh relationship for a brand-new student/term and return its view. */
async function raiseFresh(h, ctx, over = {}) {
  freshCounter += 1;
  return h.workflow.raise(ctx, {
    studentId: `stu-new-${freshCounter}`,
    studentName: over.studentName || 'Test Student',
    grade: '5', section: 'A',
    guardianUserId: over.guardianUserId || 'gu-test',
    guardianName: 'Test Guardian',
    term: `Term 2 · 2026-27 · ${freshCounter}`,
    dueDate: TODAY,
    ...over,
  });
}

module.exports = { buildHarness, contextFor, principalCtx, raiseFresh, TODAY };
