'use strict';

/**
 * RequestContext — the tenant/identity envelope threaded through every request.
 *
 * A cornerstone of the architecture: NO service or repository method runs
 * without a context. It guarantees that every read and write is scoped to a
 * `schoolId` (+ optional `campusId` and `academicYearId`) so the system is
 * multi-tenant-safe from day one and ready for Postgres row-level isolation.
 *
 * @typedef {Object} RequestContext
 * @property {string}  schoolId        - REQUIRED tenant key
 * @property {string=} campusId        - optional sub-tenant key
 * @property {string=} academicYearId  - optional academic-year scope
 * @property {string=} userId          - authenticated actor, if any
 * @property {string=} role            - actor role (domain/enums UserRole)
 * @property {string=} workflowRunId   - set when the actor is a workflow, not a human
 * @property {string=} requestId       - correlation id for tracing/audit
 */

/**
 * Build a RequestContext from an Express request. In Phase 0 the values come
 * from headers / a mock identity; later they will come from a verified JWT.
 *
 * @param {import('express').Request} req
 * @returns {RequestContext}
 */
function fromRequest(req) {
  const h = req.headers || {};
  const identity = req.user || {};
  return {
    schoolId: identity.schoolId || h['x-school-id'] || null,
    campusId: identity.campusId || h['x-campus-id'] || null,
    academicYearId: identity.academicYearId || h['x-academic-year-id'] || null,
    userId: identity.id || identity.userId || h['x-user-id'] || null,
    role: identity.role || h['x-user-role'] || null,
    workflowRunId: null,
    requestId: h['x-request-id'] || null,
  };
}

/**
 * Derive a workflow context from an existing (human) context. Used by the
 * workflow-engine so machine-created rows record `createdByWorkflow`.
 *
 * @param {RequestContext} ctx
 * @param {string} workflowRunId
 * @returns {RequestContext}
 */
function asWorkflow(ctx, workflowRunId) {
  return { ...ctx, workflowRunId };
}

/** A convenience context for seeding / system tasks (no human actor). */
function systemContext(schoolId, extra = {}) {
  return { schoolId, campusId: null, academicYearId: null, userId: null, role: 'system', workflowRunId: null, ...extra };
}

module.exports = { fromRequest, asWorkflow, systemContext };
