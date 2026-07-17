'use strict';

const { EntityStatus } = require('../enums');

/**
 * The enterprise entity contract.
 *
 * EVERY persisted entity in Vidya Hive carries these fields. They are the
 * backbone of multi-tenancy (schoolId/campusId), academic-year scoping
 * (academicYearId), auditing (createdBy/updatedBy) and workflow provenance
 * (createdByWorkflow/updatedByWorkflow).
 *
 * This is intentionally expressed as a JSDoc typedef + factory rather than a
 * class: mock repositories store plain objects, and the future Prisma models
 * (see prisma/schema.prisma) mirror exactly these columns.
 *
 * @typedef {Object} BaseEntity
 * @property {string}  id
 * @property {string}  schoolId          - tenant key (required on every row)
 * @property {string=} campusId          - sub-tenant key (multi-campus schools)
 * @property {string=} academicYearId    - academic-year scope
 * @property {string}  status            - {@link EntityStatus}
 * @property {string}  createdAt         - ISO timestamp
 * @property {string}  updatedAt         - ISO timestamp
 * @property {string=} createdBy         - userId who created the row
 * @property {string=} updatedBy         - userId who last updated the row
 * @property {string=} createdByWorkflow - workflow run id, if machine-created
 * @property {string=} updatedByWorkflow - workflow run id, if machine-updated
 */

/**
 * Produce the base audit/tenant fields for a new entity given a request context.
 * Domain modules spread this into their own shape.
 *
 * @param {import('../../shared/context/RequestContext').RequestContext} ctx
 * @param {{ id: string, now: string }} opts - id + timestamp are injected
 *        (never generated here) so the layer stays pure and testable.
 * @returns {BaseEntity}
 */
function newBaseEntity(ctx, { id, now }) {
  return {
    id,
    schoolId: ctx.schoolId,
    campusId: ctx.campusId ?? null,
    academicYearId: ctx.academicYearId ?? null,
    status: EntityStatus.ACTIVE,
    createdAt: now,
    updatedAt: now,
    createdBy: ctx.workflowRunId ? null : ctx.userId ?? null,
    updatedBy: ctx.workflowRunId ? null : ctx.userId ?? null,
    createdByWorkflow: ctx.workflowRunId ?? null,
    updatedByWorkflow: ctx.workflowRunId ?? null,
  };
}

/**
 * Merge audit fields for an update.
 * @param {import('../../shared/context/RequestContext').RequestContext} ctx
 * @param {{ now: string }} opts
 */
function touch(ctx, { now }) {
  return {
    updatedAt: now,
    updatedBy: ctx.workflowRunId ? null : ctx.userId ?? null,
    updatedByWorkflow: ctx.workflowRunId ?? null,
  };
}

module.exports = { newBaseEntity, touch };
