'use strict';

const { InMemoryStore } = require('../../../database/InMemoryStore');
const { EventBus } = require('../../../events/EventBus');
const { logger } = require('../../../shared/logging/logger');
const AuditService = require('../../../audit/AuditService');
const NotificationService = require('../../../notifications/NotificationService');
const { buildIdentity } = require('../../../identity');
const { seedIdentity } = require('../../../identity/identity.seed');
const { seedAttendance } = require('../../attendance/attendance.seed');
const { seedDevelopment } = require('../development.seed');
const { buildDevelopment } = require('../index');
const { DEMO_SCHOOL_ID, DEMO_CAMPUS_ID, DEMO_ACADEMIC_YEAR_ID } = require('../../../shared/constants');

function contextFor(over = {}) {
  return {
    schoolId: DEMO_SCHOOL_ID,
    campusId: DEMO_CAMPUS_ID,
    academicYearId: DEMO_ACADEMIC_YEAR_ID,
    userId: 'user-teacher',
    role: 'teacher',
    permissions: ['manage_development', 'view_development'],
    workflowRunId: null,
    requestId: 'test',
    ...over,
  };
}

/** Principal context — the only role that may APPROVE an intervention. */
const principalCtx = (over = {}) => contextFor({ userId: 'user-principal', role: 'principal', permissions: ['approve_intervention', 'view_development'], ...over });

function buildHarness() {
  const store = new InMemoryStore();
  const eventBus = new EventBus();
  const quiet = logger.child({ test: true });

  const audit = new AuditService(store).attachToBus(eventBus);
  const notifications = new NotificationService(eventBus);

  seedIdentity(store);
  seedAttendance(store);   // provides the students roster + Ishaan's At-Risk flag (the hand-off)
  seedDevelopment(store);
  const identity = buildIdentity({ store, logger: quiet });

  const development = buildDevelopment({
    store, logger: quiet, eventBus, audit, notifications,
    requireAuth: (req, res, next) => next(),
    authorizationService: identity.authorizationService,
  });

  const events = [];
  const names = require('../events').DEV_EVENTS;
  Object.values(names).forEach((n) => eventBus.subscribe(n, (e) => events.push(e)));
  eventBus.subscribe('NotificationCreated', (e) => events.push(e));

  return { store, eventBus, events, development, workflow: development.services.workflow, attentionProvider: development.attentionProvider };
}

module.exports = { buildHarness, contextFor, principalCtx };
