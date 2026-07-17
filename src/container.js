'use strict';

/**
 * Composition Root (dependency-injection container).
 *
 * The single place that constructs concrete implementations and wires the whole
 * platform together. Nothing else does `new XService()`. This keeps the
 * dependency graph acyclic and makes the mock → Prisma swap a change localized
 * to the identity composition + repository selection.
 *
 * This build wires ONLY the platform + identity foundation. Business workflow
 * modules are intentionally absent (they arrive in later phases).
 */
const { store } = require('./database/InMemoryStore');
const { eventBus } = require('./events/EventBus');
const { logger } = require('./shared/logging/logger');
const { isEnabled } = require('./configuration/feature-flags/featureFlags');

const AuditService = require('./audit/AuditService');
const NotificationService = require('./notifications/NotificationService');
const WorkflowRegistry = require('./workflow-engine/WorkflowRegistry');
const WorkflowEngine = require('./workflow-engine/WorkflowEngine');
const DecisionEngine = require('./decision-engine/DecisionEngine');

const { buildIdentity } = require('./identity');
const { seedIdentity } = require('./identity/identity.seed');

function buildContainer() {
  // Cross-cutting platform services
  const audit = new AuditService(store).attachToBus(eventBus);
  const notifications = new NotificationService(eventBus);

  // Orchestration + recommendation skeletons (gated by feature flags; not run)
  const workflowEngine = new WorkflowEngine({
    registry: new WorkflowRegistry(),
    eventBus,
    logger: logger.child({ module: 'workflow-engine' }),
    enabled: () => isEnabled('workflowEngine'),
  });
  const decisionEngine = new DecisionEngine({
    logger: logger.child({ module: 'decision-engine' }),
    enabled: () => isEnabled('decisionEngine'),
  });

  // Identity foundation (repositories, services, auth/authz, middleware, routers)
  const identity = buildIdentity({ store, logger });

  return { store, eventBus, logger, audit, notifications, workflowEngine, decisionEngine, identity };
}

/** Populate the in-memory store with the identity foundation (mock-first, no DB). */
function seedAll() {
  seedIdentity(store);
}

module.exports = { buildContainer, seedAll };
