'use strict';

/**
 * WorkflowRegistry — holds the declarative workflow definitions the engine can
 * run. Definitions live under src/workflows/ and are registered here at startup.
 *
 * SKELETON: registration works; execution does not exist yet (see WorkflowEngine).
 * This lets future workflows be added with zero architectural change — the whole
 * point of the platform.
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
