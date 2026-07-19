'use strict';

/**
 * Test harness — builds a fully wired admission module over a FRESH in-memory
 * store, so every test file starts from a clean, isolated tenant state.
 */
const { InMemoryStore } = require('../../../database/InMemoryStore');
const { EventBus } = require('../../../events/EventBus');
const { logger } = require('../../../shared/logging/logger');
const AuditService = require('../../../audit/AuditService');
const NotificationService = require('../../../notifications/NotificationService');
const { buildIdentity } = require('../../../identity');
const { seedIdentity } = require('../../../identity/identity.seed');
const { buildAdmission } = require('../index');
const { DEMO_SCHOOL_ID, DEMO_CAMPUS_ID, DEMO_ACADEMIC_YEAR_ID } = require('../../../shared/constants');

/** A request context as the School Context resolver would produce it. */
function contextFor(schoolId = DEMO_SCHOOL_ID, over = {}) {
  return {
    schoolId,
    campusId: DEMO_CAMPUS_ID,
    academicYearId: DEMO_ACADEMIC_YEAR_ID,
    userId: 'user-admin',
    role: 'admin',
    permissions: ['all'],
    workflowRunId: null,
    requestId: 'test',
    ...over,
  };
}

function buildHarness() {
  const store = new InMemoryStore();
  const eventBus = new EventBus();
  const quiet = logger.child({ test: true });

  const audit = new AuditService(store).attachToBus(eventBus);
  const notifications = new NotificationService(eventBus);

  seedIdentity(store);
  const identity = buildIdentity({ store, logger: quiet });

  const admission = buildAdmission({
    store, logger: quiet, eventBus, audit, notifications,
    identity: identity.services,
    requireAuth: (req, res, next) => next(),
    authorizationService: identity.authorizationService,
  });

  // Capture every published domain event for assertions.
  const events = [];
  const names = require('../events').ADMISSION_EVENTS;
  Object.values(names).forEach((n) => eventBus.subscribe(n, (e) => events.push(e)));
  eventBus.subscribe('NotificationCreated', (e) => events.push(e));

  return { store, eventBus, audit, notifications, identity, admission, events, workflow: admission.services.workflow };
}

/** Drive an admission to a given stage. Grade '1' needs no assessment. */
async function createEnquiry(h, ctx, over = {}) {
  const { result } = await h.workflow.startEnquiry(ctx, {
    firstName: 'Aarav', lastName: 'Sharma', dateOfBirth: '2019-04-11',
    gradeApplyingFor: '1',
    guardianFirstName: 'Priya', guardianLastName: 'Sharma',
    guardianEmail: 'priya.sharma@example.com', guardianPhone: '9000000011',
    guardianRelationship: 'mother',
    ...over,
  });
  return result;
}

module.exports = { buildHarness, contextFor, createEnquiry, DEMO_SCHOOL_ID, DEMO_ACADEMIC_YEAR_ID };
