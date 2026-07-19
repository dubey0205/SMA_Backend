'use strict';

const AppError = require('../shared/http/AppError');
const { createEvent } = require('../events/DomainEvent');
const { nowIso } = require('../shared/utils/id');

/** Pseudo-state a run occupies before it has started. */
const NO_STATE = 'NONE';

/**
 * WorkflowEngine — the deterministic orchestration runtime.
 *
 * Vidya Hive is workflow-first: a business journey is declared as a **state
 * machine** (states + commands + transitions) and the engine is the only thing
 * allowed to move a run from one state to the next. This is what makes the
 * sequence a first-class, enforced business rule rather than an accident of
 * call order — dispatching a command that is not legal from the current state is
 * rejected, so (for example) payment can never precede offer acceptance.
 *
 * Division of responsibility (SOLID / clean architecture):
 *  - **Definition** declares the journey: which command is legal where.
 *  - **Action** (in the definition) calls domain **services** — all business
 *    logic lives there, never in the engine and never in a controller.
 *  - **Engine** enforces legality, persists run state, appends history, and
 *    publishes the domain events an action returns.
 *
 * Long-running by design: a run simply waits in its current state until the next
 * command arrives (a human decision, a payment, an external signal).
 */
class WorkflowEngine {
  /**
   * @param {object} deps
   * @param {import('./WorkflowRegistry')} deps.registry
   * @param {import('../events/EventBus').EventBus} deps.eventBus
   * @param {import('./WorkflowRunRepository')} deps.runRepository
   * @param {object} [deps.services] - domain services made available to actions
   * @param {import('../shared/logging/logger').Logger} [deps.logger]
   * @param {() => boolean} [deps.enabled]
   */
  constructor({ registry, eventBus, runRepository, failureRepository, services = {}, logger, enabled }) {
    this.registry = registry;
    this.eventBus = eventBus;
    this.runRepository = runRepository;
    this.failureRepository = failureRepository || null;
    this.services = services;
    this.logger = logger;
    this.enabled = enabled || (() => true);
  }

  /**
   * Record a refused/failed command so stuck work is visible (e.g. on the
   * Principal's attention dashboard). Never masks the original error.
   * @private
   */
  async _recordFailure(ctx, details, error) {
    if (!this.failureRepository) return;
    try {
      await this.failureRepository.create(ctx, {
        ...details,
        code: error.code || 'UNKNOWN',
        message: error.message,
        statusCode: error.statusCode || 500,
        failedAt: nowIso(),
      });
    } catch (recordingError) {
      this.logger?.warn('workflow.failure.record_failed', { error: recordingError.message });
    }
  }

  registerAll(definitions = []) {
    definitions.forEach((d) => this.registry.register(d));
    return this;
  }

  available() {
    return this.registry.list().map((d) => ({ id: d.id, version: d.version || 1 }));
  }

  /** Commands legal from a run's current state (drives UI and error messages). */
  allowedCommands(definitionId, state) {
    const def = this.registry.get(definitionId);
    if (!def) return [];
    return Object.keys(def.transitions?.[state] || {});
  }

  /**
   * Dispatch a command against a workflow run — the ONLY way a journey advances.
   *
   * @param {import('../shared/context/RequestContext').RequestContext} ctx
   * @param {{ definitionId: string, runId?: string, command: string, payload?: object }} input
   * @returns {Promise<{ run: object, result: object }>}
   */
  async dispatch(ctx, { definitionId, runId, command, payload = {} }) {
    if (!this.enabled()) {
      throw new AppError('Workflow engine is not enabled', 501, 'WORKFLOW_ENGINE_DISABLED');
    }
    const definition = this.registry.get(definitionId);
    if (!definition) throw new AppError(`Unknown workflow: ${definitionId}`, 404, 'WORKFLOW_NOT_FOUND');

    // Load the run (or prepare to create one for the start command).
    let run = null;
    if (runId) {
      run = await this.runRepository.findById(ctx, runId);
      if (!run) throw AppError.notFound('Workflow run');
      if (run.runStatus !== 'running') {
        throw new AppError(`Workflow run is ${run.runStatus}`, 409, 'WORKFLOW_RUN_CLOSED');
      }
    }

    const currentState = run ? run.state : NO_STATE;
    const failureContext = {
      definitionId,
      runId: run ? run.id : null,
      subjectId: run ? run.subjectId : null,
      command,
      fromState: currentState,
    };

    try {
      return await this._advance(ctx, { definition, definitionId, run, currentState, command, payload });
    } catch (error) {
      await this._recordFailure(ctx, failureContext, error);
      throw error;
    }
  }

  /**
   * Perform the transition itself. Separated so every failure path — an illegal
   * command, a failed guard, or a failing action — is recorded uniformly.
   * @private
   */
  async _advance(ctx, { definition, definitionId, run, currentState, command, payload }) {
    const transition = definition.transitions?.[currentState]?.[command];

    if (!transition) {
      throw new AppError(
        `Command "${command}" is not allowed from state "${currentState}"`,
        409,
        'WORKFLOW_INVALID_TRANSITION',
        { currentState, command, allowed: this.allowedCommands(definitionId, currentState) },
      );
    }

    // Guards express preconditions; they never mutate.
    if (transition.guard) {
      await transition.guard({ ctx, run, payload, services: this.services });
    }

    // The action performs business work by calling services, and reports what
    // changed plus the domain events to publish.
    const outcome =
      (await transition.action({ ctx, run, payload, services: this.services })) || {};
    const { data = {}, events = [], subjectId } = outcome;

    const historyEntry = {
      at: nowIso(),
      command,
      from: currentState,
      to: transition.to,
      actorId: ctx.workflowRunId ? null : ctx.userId || null,
    };

    if (!run) {
      run = await this.runRepository.create(ctx, {
        definitionId,
        version: definition.version || 1,
        state: transition.to,
        runStatus: (definition.terminalStates || []).includes(transition.to) ? 'completed' : 'running',
        subjectId: subjectId || null,
        data,
        history: [historyEntry],
      });
    } else {
      run = await this.runRepository.update(ctx, run.id, {
        state: transition.to,
        runStatus: (definition.terminalStates || []).includes(transition.to) ? 'completed' : 'running',
        subjectId: subjectId || run.subjectId,
        data: { ...run.data, ...data },
        history: [...(run.history || []), historyEntry],
      });
    }

    // Publish domain events only after the state change is durable.
    for (const e of events) {
      await this.eventBus.publish(createEvent(e.name, ctx, { ...e.payload, workflowRunId: run.id }));
    }

    this.logger?.info('workflow.transition', {
      definitionId, runId: run.id, command, from: currentState, to: transition.to,
    });

    return { run, result: outcome.result || null };
  }
}

module.exports = WorkflowEngine;
module.exports.NO_STATE = NO_STATE;
