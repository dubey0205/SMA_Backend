'use strict';

const { newId, nowIso } = require('../shared/utils/id');

/**
 * AuditService — records who/what/when for every meaningful mutation.
 *
 * Phase 0 writes audit entries into the in-memory store; later the same
 * interface writes to an append-only Postgres table (or an external audit
 * sink). Because entities already carry createdBy/updatedBy/*ByWorkflow, this
 * service captures the richer "action" trail on top of that.
 *
 * Wiring: subscribe it to the EventBus so every domain event is auditable, and
 * call `record()` directly from services for non-event actions.
 */
class AuditService {
  /** @param {import('../database/InMemoryStore').InMemoryStore} store */
  constructor(store) {
    this.store = store;
    this.collection = 'audit_log';
  }

  /**
   * @param {import('../shared/context/RequestContext').RequestContext} ctx
   * @param {{ action: string, entity: string, entityId?: string, before?: object, after?: object }} entry
   */
  record(ctx, entry) {
    const row = {
      id: newId(),
      at: nowIso(),
      schoolId: ctx.schoolId,
      campusId: ctx.campusId ?? null,
      academicYearId: ctx.academicYearId ?? null,
      actorId: ctx.userId ?? null,
      actorRole: ctx.role ?? null,
      workflowRunId: ctx.workflowRunId ?? null,
      requestId: ctx.requestId ?? null,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId ?? null,
      before: entry.before ?? null,
      after: entry.after ?? null,
    };
    this.store.collection(this.collection).set(row.id, row);
    return row;
  }

  /** Subscribe to the event bus so every domain event lands in the audit log. */
  attachToBus(eventBus) {
    const handler = (event) => {
      this.record(
        { schoolId: event.schoolId, campusId: event.campusId, academicYearId: event.academicYearId, userId: event.actorId },
        { action: `event:${event.name}`, entity: 'event', entityId: event.id, after: event.payload },
      );
    };
    for (const name of Object.values(require('../events/definitions').EVENTS)) {
      eventBus.subscribe(name, handler);
    }
    return this;
  }
}

module.exports = AuditService;
