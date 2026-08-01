'use strict';

/**
 * WorkflowRegistry — holds the declarative workflow definitions the engine
 * executes at runtime. Definitions are registered here at startup (the live
 * `student-admission` workflow is registered in modules/admission).
 *
 * Registration is decoupled from execution (see WorkflowEngine), so new
 * workflows are added with zero architectural change — the whole point of the
 * platform.
 */
class WorkflowRegistry {
  constructor() {
    /** @type {Map<string, object>} */
    this._definitions = new Map();
  }

  /** @param {{ id: string, version?: number, steps?: any[] }} definition */
  register(definition) {
    if (!definition || !definition.id) throw new Error('Workflow definition needs an id');
    this._definitions.set(definition.id, definition);
    return this;
  }

  get(id) {
    return this._definitions.get(id) || null;
  }

  list() {
    return Array.from(this._definitions.values());
  }
}

module.exports = WorkflowRegistry;
