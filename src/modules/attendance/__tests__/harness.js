'use strict';

/**
 * Attendance test harness — a fully wired attendance module over a FRESH store,
 * seeded with the identity foundation and the attendance reference data, so every
 * test starts from clean, isolated tenant state.
 */
const { InMemoryStore } = require('../../../database/InMemoryStore');
const { EventBus } = require('../../../events/EventBus');
const { logger } = require('../../../shared/logging/logger');
const AuditService = require('../../../audit/AuditService');
const NotificationService = require('../../../notifications/NotificationService');
const { buildIdentity } = require('../../../identity');
const { seedIdentity } = require('../../../identity/identity.seed');
const { seedAttendance } = require('../attendance.seed');
const { buildAttendance } = require('../index');
const { DEMO_SCHOOL_ID, DEMO_CAMPUS_ID, DEMO_ACADEMIC_YEAR_ID } = require('../../../shared/constants');

const TODAY = new Date().toISOString().slice(0, 10);

/** A request context as the School Context resolver would produce it (a Teacher). */
function contextFor(over = {}) {
  return {
    schoolId: DEMO_SCHOOL_ID,
    campusId: DEMO_CAMPUS_ID,
    academicYearId: DEMO_ACADEMIC_YEAR_ID,
    userId: 'user-teacher',
    role: 'teacher',
    permissions: ['mark_attendance', 'view_attendance'],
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
  seedAttendance(store);
  const identity = buildIdentity({ store, logger: quiet });

  const attendance = buildAttendance({
    store, logger: quiet, eventBus, audit, notifications,
    requireAuth: (req, res, next) => next(),
    authorizationService: identity.authorizationService,
  });

  const events = [];
  const names = require('../events').ATTENDANCE_EVENTS;
  Object.values(names).forEach((n) => eventBus.subscribe(n, (e) => events.push(e)));
  eventBus.subscribe('NotificationCreated', (e) => events.push(e));

  return {
    store, eventBus, events, attendance,
    workflow: attendance.services.workflow,
    attendanceService: attendance.services.attendanceService,
    attentionProvider: attendance.attentionProvider,
  };
}

/** Mark every student in a session Present except the given absentees. */
function presentExcept(status, absentIds = []) {
  return status.marks
    .filter((m) => m.status !== 'excused') // leave approved-leave Excused as-is
    .map((m) => ({ studentId: m.studentId, status: absentIds.includes(m.studentId) ? 'absent' : 'present' }));
}

module.exports = { buildHarness, contextFor, presentExcept, TODAY, DEMO_SCHOOL_ID };
