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
const DecisionEngine = require('./decision-engine/DecisionEngine');

const { buildIdentity } = require('./identity');
const { seedIdentity } = require('./identity/identity.seed');
const { buildAdmission } = require('./modules/admission');
const { buildAttendance } = require('./modules/attendance');
const { seedAttendance } = require('./modules/attendance/attendance.seed');
const { buildFees } = require('./modules/fees');
const { seedFees } = require('./modules/fees/fee.seed');
const { buildDevelopment } = require('./modules/development');
const { seedDevelopment } = require('./modules/development/development.seed');

function buildContainer() {
  // Cross-cutting platform services
  const audit = new AuditService(store).attachToBus(eventBus);
  const notifications = new NotificationService(eventBus);

  // Recommendation skeleton (gated; not run)
  const decisionEngine = new DecisionEngine({
    logger: logger.child({ module: 'decision-engine' }),
    enabled: () => isEnabled('decisionEngine'),
  });

  // Identity foundation (repositories, services, auth/authz, middleware, routers)
  const identity = buildIdentity({ store, logger });

  // Workflow 1 — Student Admission. Owns its workflow engine instance, which the
  // platform exposes as the container's workflow engine.
  const admission = buildAdmission({
    store, logger, eventBus, audit, notifications,
    identity: identity.services,
    requireAuth: identity.middleware.requireAuth,
    authorizationService: identity.authorizationService,
  });

  // Workflow 2 — Daily Attendance. Owns its own workflow engine instance.
  const attendance = buildAttendance({
    store, logger, eventBus, audit, notifications,
    requireAuth: identity.middleware.requireAuth,
    authorizationService: identity.authorizationService,
  });

  // Workflow 3 — Fee Relationship (relationship-first, not collections).
  const fees = buildFees({
    store, logger, eventBus, audit, notifications,
    requireAuth: identity.middleware.requireAuth,
    authorizationService: identity.authorizationService,
  });

  // Workflow 4 — Student Development (growth & support; reuses the intervention spine).
  const development = buildDevelopment({
    store, logger, eventBus, audit, notifications,
    requireAuth: identity.middleware.requireAuth,
    authorizationService: identity.authorizationService,
  });

  // Attention dashboard — aggregates what needs a human's attention across
  // workflows. Modules contribute providers; adding a workflow later needs no
  // change here beyond one `register` call.
  const AttentionRegistry = require('./attention/AttentionRegistry');
  const AttentionController = require('./attention/AttentionController');
  const { createAttentionRouter } = require('./attention/attention.routes');

  const attentionRegistry = new AttentionRegistry({ logger: logger.child({ module: 'attention' }) });
  attentionRegistry.register(admission.attentionProvider);
  attentionRegistry.register(attendance.attentionProvider);
  attentionRegistry.register(fees.attentionProvider);
  attentionRegistry.register(development.attentionProvider);
  const attentionRouter = createAttentionRouter({
    controller: new AttentionController({ registry: attentionRegistry }),
    requireAuth: identity.middleware.requireAuth,
    authorizationService: identity.authorizationService,
  });

  return {
    store, eventBus, logger, audit, notifications, decisionEngine,
    identity, admission, attendance, fees, development,
    attention: { registry: attentionRegistry, router: attentionRouter },
    workflowEngine: admission.engine,
  };
}

/** Populate the in-memory store with the identity foundation + reference data (mock-first, no DB). */
function seedAll() {
  seedIdentity(store);
  seedAttendance(store);
  seedFees(store);
  seedDevelopment(store);
}

module.exports = { buildContainer, seedAll };
