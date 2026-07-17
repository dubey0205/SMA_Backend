'use strict';

/**
 * EventBus — a minimal, synchronous, in-memory publish/subscribe seam.
 *
 * Phase 0 keeps it deliberately trivial: publishers call `publish(event)` and
 * registered handlers run. The important thing is the *seam*, not the
 * implementation. When scale demands it, this is replaced by a real broker
 * (see `src/queues/`) — publishers and subscribers are untouched because they
 * only know this interface.
 *
 * Handlers must never throw fatally; a failing subscriber is logged and does
 * not break the publisher (at-least-once delivery semantics come with the real
 * queue later).
 */
class EventBus {
  constructor() {
    /** @type {Map<string, Function[]>} */
    this._handlers = new Map();
  }

  /** @param {string} eventName @param {(event: object) => void|Promise<void>} handler */
  subscribe(eventName, handler) {
    if (!this._handlers.has(eventName)) this._handlers.set(eventName, []);
    this._handlers.get(eventName).push(handler);
    return this;
  }

  /** @param {import('./DomainEvent').DomainEvent} event */
  async publish(event) {
    const handlers = this._handlers.get(event.name) || [];
    for (const handler of handlers) {
      try {
        await handler(event);
      } catch (err) {
        console.error(`[EventBus] handler for "${event.name}" failed:`, err.message);
      }
    }
  }
}

const eventBus = new EventBus();

module.exports = { EventBus, eventBus };
