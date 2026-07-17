'use strict';

const { newId, nowIso } = require('../shared/utils/id');

/**
 * DomainEvent — the base shape for everything that "happened" in the system.
 *
 * Vidya Hive is workflow-first: side effects (notifications, downstream
 * workflows, analytics) are never done inline. Instead a module records a
 * domain event, and subscribers (workflow-engine, notification dispatcher,
 * audit) react. Phase 0 ships the definitions + an in-memory bus; queues come
 * later without changing publishers.
 *
 * Every event is tenant-stamped so multi-tenant routing is possible.
 *
 * @typedef {Object} DomainEvent
 * @property {string} id
 * @property {string} name            - e.g. "StudentAdmitted"
 * @property {string} occurredAt      - ISO timestamp
 * @property {string} schoolId
 * @property {string=} campusId
 * @property {string=} academicYearId
 * @property {string=} actorId        - user or workflow that caused it
 * @property {object}  payload        - event-specific data
 */

/**
 * @param {string} name
 * @param {import('../shared/context/RequestContext').RequestContext} ctx
 * @param {object} payload
 * @returns {DomainEvent}
 */
function createEvent(name, ctx, payload = {}) {
  return {
    id: newId(),
    name,
    occurredAt: nowIso(),
    schoolId: ctx.schoolId,
    campusId: ctx.campusId ?? null,
    academicYearId: ctx.academicYearId ?? null,
    actorId: ctx.workflowRunId || ctx.userId || null,
    payload,
  };
}

module.exports = { createEvent };
