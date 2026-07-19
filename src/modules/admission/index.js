'use strict';

/**
 * Admission module composition (Workflow 1).
 *
 * Wires the module's repositories → services → workflow engine → controller →
 * router. This is the only place concrete implementations are chosen, so the
 * mock → Prisma swap stays a one-file change.
 *
 * @param {object} deps
 * @param {import('../../database/InMemoryStore').InMemoryStore} deps.store
 * @param {import('../../shared/logging/logger').Logger} deps.logger
 * @param {import('../../events/EventBus').EventBus} deps.eventBus
 * @param {import('../../audit/AuditService')} deps.audit
 * @param {import('../../notifications/NotificationService')} deps.notifications
 * @param {object} deps.identity - identity services (users, guardians)
 * @param {Function} deps.requireAuth
 * @param {import('../../identity/authorization/AuthorizationService')} deps.authorizationService
 */
function buildAdmission({ store, logger, eventBus, audit, notifications, identity, requireAuth, authorizationService }) {
  const log = logger.child({ module: 'admission' });

  // ── Repositories (mock implementations of the module's interfaces) ─────────
  const ApplicantMockRepository = require('./repositories/mock/ApplicantMockRepository');
  const AdmissionMockRepository = require('./repositories/mock/AdmissionMockRepository');
  const OfferMockRepository = require('./repositories/mock/OfferMockRepository');
  const SeatReservationMockRepository = require('./repositories/mock/SeatReservationMockRepository');
  const AdmissionTimelineMockRepository = require('./repositories/mock/AdmissionTimelineMockRepository');
  const StudentMockRepository = require('./repositories/mock/StudentMockRepository');

  const repositories = {
    applicant: new ApplicantMockRepository(store),
    admission: new AdmissionMockRepository(store),
    offer: new OfferMockRepository(store),
    seat: new SeatReservationMockRepository(store),
    timeline: new AdmissionTimelineMockRepository(store),
    student: new StudentMockRepository(store),
  };

  // ── Services (all business logic) ─────────────────────────────────────────
  const ApplicantService = require('./services/ApplicantService');
  const AdmissionService = require('./services/AdmissionService');
  const OfferService = require('./services/OfferService');
  const SeatService = require('./services/SeatService');
  const TimelineService = require('./services/TimelineService');
  const GuardianAccountService = require('./services/GuardianAccountService');
  const { AdmissionConfigProvider } = require('./admission.config');

  const applicantService = new ApplicantService({ repository: repositories.applicant, logger: log });
  const admissionService = new AdmissionService({
    repository: repositories.admission,
    studentRepository: repositories.student,
    applicantService,
    logger: log,
  });
  const offerService = new OfferService({ repository: repositories.offer, logger: log });
  const seatService = new SeatService({ repository: repositories.seat, logger: log });
  const timelineService = new TimelineService({ repository: repositories.timeline, logger: log });
  const guardianAccountService = new GuardianAccountService({
    userService: identity.userService,
    guardianService: identity.guardianService,
    logger: log,
  });

  // ── Workflow engine + definition ──────────────────────────────────────────
  const WorkflowRegistry = require('../../workflow-engine/WorkflowRegistry');
  const WorkflowEngine = require('../../workflow-engine/WorkflowEngine');
  const WorkflowRunRepository = require('../../workflow-engine/WorkflowRunRepository');
  const { studentAdmissionWorkflow } = require('./workflow/student-admission.workflow');
  const { isEnabled } = require('../../configuration/feature-flags/featureFlags');

  const WorkflowFailureRepository = require('../../workflow-engine/WorkflowFailureRepository');
  const runRepository = new WorkflowRunRepository(store);
  const failureRepository = new WorkflowFailureRepository(store);
  const engine = new WorkflowEngine({
    registry: new WorkflowRegistry(),
    eventBus,
    runRepository,
    failureRepository,
    logger: logger.child({ module: 'workflow-engine' }),
    enabled: () => isEnabled('workflowEngine'),
    services: {
      applicantService, admissionService, offerService, seatService,
      timelineService, guardianAccountService,
      config: new AdmissionConfigProvider(),
      notifications, audit, logger: log,
    },
  });
  engine.registerAll([studentAdmissionWorkflow]);

  // ── Workflow facade → controller → router ─────────────────────────────────
  const AdmissionWorkflowService = require('./services/AdmissionWorkflowService');
  const AdmissionController = require('./AdmissionController');
  const { createAdmissionRouter } = require('./admission.routes');

  const workflow = new AdmissionWorkflowService({
    engine, runRepository, admissionService, timelineService, logger: log,
  });
  const controller = new AdmissionController({ workflow });
  const router = createAdmissionRouter({ controller, requireAuth, authorizationService });

  // ── Attention provider (contribution to the Principal's dashboard) ────────
  const AdmissionAttentionService = require('./services/AdmissionAttentionService');
  const attentionService = new AdmissionAttentionService({
    admissionRepository: repositories.admission,
    applicantRepository: repositories.applicant,
    offerRepository: repositories.offer,
    timelineRepository: repositories.timeline,
    runRepository,
    failureRepository,
    config: new AdmissionConfigProvider(),
    logger: log,
  });

  return {
    repositories,
    services: { applicantService, admissionService, offerService, seatService, timelineService, guardianAccountService, workflow, attentionService },
    engine,
    runRepository,
    failureRepository,
    router,
    /** Registered with the AttentionRegistry by the composition root. */
    attentionProvider: { source: 'admission', collect: (ctx, now) => attentionService.collect(ctx, now) },
  };
}

module.exports = { buildAdmission };
