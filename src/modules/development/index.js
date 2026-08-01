'use strict';

/**
 * Student Development module composition (Workflow 4). Wires repositories →
 * services → workflow engine → controller → router, reusing every platform
 * primitive (engine, attention registry, audit, notifications, school context).
 */
function buildDevelopment({ store, logger, eventBus, audit, notifications, requireAuth, authorizationService }) {
  const log = logger.child({ module: 'development' });

  const DevelopmentCaseMockRepository = require('./repositories/mock/DevelopmentCaseMockRepository');
  const ObservationMockRepository = require('./repositories/mock/ObservationMockRepository');
  const GrowthTimelineMockRepository = require('./repositories/mock/GrowthTimelineMockRepository');
  const StudentReadRepository = require('./repositories/mock/StudentReadRepository');
  const AtRiskFlagReadRepository = require('./repositories/mock/AtRiskFlagReadRepository');

  const repositories = {
    case: new DevelopmentCaseMockRepository(store),
    observation: new ObservationMockRepository(store),
    timeline: new GrowthTimelineMockRepository(store),
    student: new StudentReadRepository(store),
    atRisk: new AtRiskFlagReadRepository(store),
  };

  const GrowthTimelineService = require('./services/GrowthTimelineService');
  const DevelopmentService = require('./services/DevelopmentService');
  const { DevelopmentConfigProvider } = require('./development.config');

  const timelineService = new GrowthTimelineService({ repository: repositories.timeline, logger: log });
  const config = new DevelopmentConfigProvider();
  const developmentService = new DevelopmentService({
    caseRepository: repositories.case,
    observationRepository: repositories.observation,
    studentRepository: repositories.student,
    atRiskRepository: repositories.atRisk,
    timelineService,
    config,
    logger: log,
  });

  const WorkflowRegistry = require('../../workflow-engine/WorkflowRegistry');
  const WorkflowEngine = require('../../workflow-engine/WorkflowEngine');
  const WorkflowRunRepository = require('../../workflow-engine/WorkflowRunRepository');
  const WorkflowFailureRepository = require('../../workflow-engine/WorkflowFailureRepository');
  const { studentDevelopmentWorkflow } = require('./workflow/student-development.workflow');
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
    services: { developmentService, config, notifications, audit, logger: log },
  });
  engine.registerAll([studentDevelopmentWorkflow]);

  const DevelopmentWorkflowService = require('./services/DevelopmentWorkflowService');
  const DevelopmentController = require('./DevelopmentController');
  const { createDevelopmentRouter } = require('./development.routes');

  const workflow = new DevelopmentWorkflowService({ engine, runRepository, developmentService, config, logger: log });
  const controller = new DevelopmentController({ workflow });
  const router = createDevelopmentRouter({ controller, requireAuth, authorizationService });

  const DevelopmentAttentionService = require('./services/DevelopmentAttentionService');
  const attentionService = new DevelopmentAttentionService({ caseRepository: repositories.case, atRiskRepository: repositories.atRisk, config, logger: log });

  return {
    repositories,
    services: { developmentService, timelineService, workflow, attentionService },
    engine,
    runRepository,
    failureRepository,
    router,
    attentionProvider: { source: 'development', collect: (ctx, now) => attentionService.collect(ctx, now) },
  };
}

module.exports = { buildDevelopment };
