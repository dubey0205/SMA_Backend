'use strict';

/**
 * Composition Root (poor-man's DI container).
 *
 * The ONE place that decides which concrete implementations satisfy each
 * interface, and wires modules together. Nothing else in the codebase does
 * `new SomeRepository()` — everything receives its collaborators here. This is
 * what makes the mock → Prisma swap a single-file change and keeps the graph
 * acyclic.
 *
 * Repository selection is driven by feature flags so a future Prisma rollout is
 * a config toggle, not a code edit.
 */
const { store } = require('./database/InMemoryStore');
const { eventBus } = require('./events/EventBus');
const { isEnabled } = require('./configuration/feature-flags/featureFlags');

const AuditService = require('./audit/AuditService');
const NotificationService = require('./notifications/NotificationService');

const AdmissionRepository = require('./modules/admission/AdmissionRepository');
const AdmissionService = require('./modules/admission/AdmissionService');
const { createAdmissionController, createAdmissionRouter } = require('./modules/admission/admission.routes');

const { seedAdmission } = require('./modules/admission/admission.seed');
const { DEMO_SCHOOL_ID } = require('./shared/constants');

/**
 * Pick a repository implementation for a module.
 * Phase 0: always mock. Later: `usePrismaRepositories` flag returns the Prisma
 * impl from repositories/future-prisma/ — callers are unaffected.
 */
function resolveRepository(MockRepo /*, PrismaRepo */) {
  if (isEnabled('usePrismaRepositories')) {
    throw new Error('Prisma repositories are not implemented yet (Phase 0 is mock-only).');
  }
  return new MockRepo(store);
}

function buildContainer() {
  // Cross-cutting services
  const audit = new AuditService(store).attachToBus(eventBus);
  const notifications = new NotificationService(eventBus);

  // Admission module
  const admissionRepository = resolveRepository(AdmissionRepository);
  const admissionService = new AdmissionService({ repository: admissionRepository, eventBus, notifications });
  const admissionController = createAdmissionController({ service: admissionService });
  const admissionRouter = createAdmissionRouter({ controller: admissionController });

  return {
    store,
    eventBus,
    audit,
    notifications,
    routers: {
      admission: admissionRouter,
    },
  };
}

/** Populate the in-memory store with demo data (mock-first, no DB). */
function seedAll() {
  seedAdmission(store, DEMO_SCHOOL_ID);
}

module.exports = { buildContainer, seedAll };
