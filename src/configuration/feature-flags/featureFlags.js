'use strict';

/**
 * Feature flags — toggles that can be scoped per platform, per tenant
 * (schoolId), or per cohort. Lets us ship the new architecture incrementally
 * and dark-launch the workflow-engine / decision-engine without branching code.
 *
 * Phase 0: static defaults + a resolver signature that already accepts a
 * context, so callers are future-proof when a real flag store lands.
 */
const DEFAULT_FLAGS = Object.freeze({
  workflowEngine: true, // Workflow 1 (Student Admission) runs on the engine
  decisionEngine: false, // recommendations not implemented yet
  useMockRepositories: true, // Phase 0: everything is mock-backed
  usePrismaRepositories: false,
});

/**
 * @param {string} flag
 * @param {{ schoolId?: string }} [ctx]
 * @returns {boolean}
 */
function isEnabled(flag, ctx = {}) {
  // Future: look up per-tenant overrides by ctx.schoolId before falling back.
  void ctx;
  return Boolean(DEFAULT_FLAGS[flag]);
}

module.exports = { DEFAULT_FLAGS, isEnabled };
