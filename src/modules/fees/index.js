'use strict';

/**
 * Fee Relationship module composition (Workflow 3). Wires repositories →
 * services → workflow engine → controller → router, exactly like admission and
 * attendance. The one place concrete implementations are chosen.
 */
function buildFees({ store, logger, eventBus, audit, notifications, requireAuth, authorizationService }) {
  const log = logger.child({ module: 'fees' });

  const FeeRelationshipMockRepository = require('./repositories/mock/FeeRelationshipMockRepository');
  const repositories = { relationship: new FeeRelationshipMockRepository(store) };

  const FeeService = require('./services/FeeService');
  const { FeeConfigProvider } = require('./fee.config');
  const feeService = new FeeService({ repository: repositories.relationship, logger: log });
  const config = new FeeConfigProvider();

  const WorkflowRegistry = require('../../workflow-engine/WorkflowRegistry');
  const WorkflowEngine = require('../../workflow-engine/WorkflowEngine');
  const WorkflowRunRepository = require('../../workflow-engine/WorkflowRunRepository');
  const WorkflowFailureRepository = require('../../workflow-engine/WorkflowFailureRepository');
  const { feeRelationshipWorkflow } = require('./workflow/fee-relationship.workflow');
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
    services: { feeService, config, notifications, audit, logger: log },
  });
  engine.registerAll([feeRelationshipWorkflow]);

  const FeeWorkflowService = require('./services/FeeWorkflowService');
  const FeeController = require('./FeeController');
  const { createFeeRouter } = require('./fee.routes');

  const workflow = new FeeWorkflowService({ engine, runRepository, feeService, config, logger: log });
  const controller = new FeeController({ workflow });
  const router = createFeeRouter({ controller, requireAuth, authorizationService });

  const FeeAttentionService = require('./services/FeeAttentionService');
  const attentionService = new FeeAttentionService({ repository: repositories.relationship, config, logger: log });

  return {
    repositories,
    services: { feeService, workflow, attentionService },
    engine,
    runRepository,
    failureRepository,
    router,
    attentionProvider: { source: 'fees', collect: (ctx, now) => attentionService.collect(ctx, now) },
  };
}

module.exports = { buildFees };
