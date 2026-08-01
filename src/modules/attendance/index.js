'use strict';

/**
 * Attendance module composition (Workflow 2 — Daily Attendance).
 *
 * Wires repositories → services → workflow engine → controller → router, exactly
 * like the admission module. The only place concrete implementations are chosen,
 * so the mock → Prisma swap stays a one-file change.
 */
function buildAttendance({ store, logger, eventBus, audit, notifications, requireAuth, authorizationService }) {
  const log = logger.child({ module: 'attendance' });

  // ── Repositories ───────────────────────────────────────────────────────────
  const AttendanceSessionMockRepository = require('./repositories/mock/AttendanceSessionMockRepository');
  const SectionMockRepository = require('./repositories/mock/SectionMockRepository');
  const StudentRosterMockRepository = require('./repositories/mock/StudentRosterMockRepository');
  const LeaveMockRepository = require('./repositories/mock/LeaveMockRepository');
  const AtRiskFlagMockRepository = require('./repositories/mock/AtRiskFlagMockRepository');

  const repositories = {
    session: new AttendanceSessionMockRepository(store),
    section: new SectionMockRepository(store),
    student: new StudentRosterMockRepository(store),
    leave: new LeaveMockRepository(store),
    atRisk: new AtRiskFlagMockRepository(store),
  };

  // ── Services ───────────────────────────────────────────────────────────────
  const AttendanceService = require('./services/AttendanceService');
  const { AttendanceConfigProvider } = require('./attendance.config');

  const attendanceService = new AttendanceService({
    sessionRepository: repositories.session,
    sectionRepository: repositories.section,
    studentRepository: repositories.student,
    leaveRepository: repositories.leave,
    atRiskRepository: repositories.atRisk,
    logger: log,
  });
  const config = new AttendanceConfigProvider();

  // ── Workflow engine + definition ───────────────────────────────────────────
  const WorkflowRegistry = require('../../workflow-engine/WorkflowRegistry');
  const WorkflowEngine = require('../../workflow-engine/WorkflowEngine');
  const WorkflowRunRepository = require('../../workflow-engine/WorkflowRunRepository');
  const WorkflowFailureRepository = require('../../workflow-engine/WorkflowFailureRepository');
  const { dailyAttendanceWorkflow } = require('./workflow/daily-attendance.workflow');
  const { isEnabled } = require('../../configuration/feature-flags/featureFlags');

  const runRepository = new WorkflowRunRepository(store);
  const failureRepository = new WorkflowFailureRepository(store);
  const engine = new WorkflowEngine({
    registry: new WorkflowRegistry(),
    eventBus,
    runRepository,
    failureRepository,
    logger: logger.child({ module: 'workflow-engine' }),
    enabled: () => isEnabled('workflowEngine'),
    services: { attendanceService, config, notifications, audit, logger: log },
  });
  engine.registerAll([dailyAttendanceWorkflow]);

  // ── Facade → controller → router ───────────────────────────────────────────
  const AttendanceWorkflowService = require('./services/AttendanceWorkflowService');
  const AttendanceController = require('./AttendanceController');
  const { createAttendanceRouter } = require('./attendance.routes');

  const workflow = new AttendanceWorkflowService({
    engine, runRepository, attendanceService, sectionRepository: repositories.section, config, logger: log,
  });
  const controller = new AttendanceController({ workflow });
  const router = createAttendanceRouter({ controller, requireAuth, authorizationService });

  // ── Attention provider ─────────────────────────────────────────────────────
  const AttendanceAttentionService = require('./services/AttendanceAttentionService');
  const attentionService = new AttendanceAttentionService({
    sessionRepository: repositories.session,
    sectionRepository: repositories.section,
    studentRepository: repositories.student,
    atRiskRepository: repositories.atRisk,
    config,
    logger: log,
  });

  return {
    repositories,
    services: { attendanceService, workflow, attentionService },
    engine,
    runRepository,
    failureRepository,
    router,
    attentionProvider: { source: 'attendance', collect: (ctx, now) => attentionService.collect(ctx, now) },
  };
}

module.exports = { buildAttendance };
