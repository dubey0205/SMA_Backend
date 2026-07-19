'use strict';

const BaseMockRepository = require('../repositories/mock/BaseMockRepository');

/**
 * WorkflowFailureRepository (mock) — records commands the engine refused or that
 * failed while executing.
 *
 * This is operational telemetry, not business data: it exists so the Principal's
 * attention dashboard can surface work that is stuck, and so failures are
 * visible rather than silently swallowed. Tenant-scoped like every repository.
 */
class WorkflowFailureRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'workflow_failures');
  }

  /** Most recent failures first. */
  async recent(ctx, limit = 20) {
    return this._scoped(ctx)
      .slice()
      .sort((a, b) => String(b.failedAt).localeCompare(String(a.failedAt)))
      .slice(0, limit);
  }
}

module.exports = WorkflowFailureRepository;
