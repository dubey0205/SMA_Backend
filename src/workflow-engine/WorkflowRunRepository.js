'use strict';

const BaseMockRepository = require('../repositories/mock/BaseMockRepository');

/**
 * WorkflowRunRepository (mock) — persists workflow run state.
 *
 * Tenant-scoped like every repository: a run belongs to one School (and, where
 * set, one Campus / Academic Year). Swappable for a Prisma implementation with
 * no engine change.
 */
class WorkflowRunRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'workflow_runs');
  }

  /** Find the run driving a given business subject (e.g. an admission id). */
  async findBySubject(ctx, subjectId) {
    return this._scoped(ctx).find((r) => r.subjectId === subjectId) || null;
  }
}

module.exports = WorkflowRunRepository;
