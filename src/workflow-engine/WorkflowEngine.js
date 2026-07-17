'use strict';

const AppError = require('../shared/http/AppError');

/**
 * WorkflowEngine — SKELETON of the deterministic orchestration runtime.
 *
 * Vidya Hive is workflow-first: this is where multi-step, cross-module business
 * processes will be executed, advancing on domain events and recording each run
 * so the rows it touches carry `createdByWorkflow` / `updatedByWorkflow`.
 *
 * Phase (this build): the seam exists and is wired into the container, but NO
 * workflow is executed. `start()` intentionally refuses to run so no business
 * behaviour is implied before its phase. Registration, discovery, and gating by
 * the `workflowEngine` feature flag all work.
 */
class WorkflowEngine {
  /**
   * @param {object} deps
   * @param {import('./WorkflowRegistry')} deps.registry
   * @param {import('../events/EventBus').EventBus} deps.eventBus
   * @param {import('../shared/logging/logger').Logger} [deps.logger]
   * @param {() => boolean} [deps.enabled] - feature-flag gate
   */
  constructor({ registry, eventBus, logger, enabled }) {
    this.registry = registry;
    this.eventBus = eventBus;
    this.logger = logger;
    this.enabled = enabled || (() => false);
  }

  /** Load definitions into the registry. */
  registerAll(definitions = []) {
    definitions.forEach((d) => this.registry.register(d));
    return this;
  }

  /** Which workflows are available (definitions only). */
  available() {
    return this.registry.list().map((d) => ({ id: d.id, version: d.version || 1 }));
  }

  /**
   * Start a workflow run. NOT IMPLEMENTED — the engine is a skeleton.
   * @param {string} workflowId
   */
  // eslint-disable-next-line no-unused-vars
  async start(workflowId, context, input) {
    if (!this.enabled()) {
      throw new AppError('Workflow engine is not enabled yet', 501, 'WORKFLOW_ENGINE_DISABLED');
    }
    throw new AppError('Workflow execution is not implemented yet', 501, 'NOT_IMPLEMENTED');
  }
}

module.exports = WorkflowEngine;
