'use strict';

const BaseService = require('../../../shared/service/BaseService');
const { nowIso } = require('../../../shared/utils/id');

/**
 * TimelineService — owns the Admission Timeline (FD-008).
 *
 * One Timeline is created automatically per admission and appended to at every
 * important business moment, from enquiry to first-day readiness. It is a
 * family- and staff-facing narrative and is deliberately SEPARATE from the audit
 * trail (which exists for accountability, not storytelling).
 */
class TimelineService extends BaseService {
  constructor({ repository, logger }) {
    super({ logger });
    this.repository = repository;
  }

  /** Automatically created with the admission — never by hand. */
  async createFor(ctx, admissionId) {
    return this.repository.create(ctx, { admissionId, entries: [] });
  }

  /** Append one narrative entry. */
  async append(ctx, admissionId, { event, summary }) {
    const timeline = await this.repository.findByAdmission(ctx, admissionId);
    this.ensureFound(timeline, 'Admission timeline');
    const entry = { at: nowIso(), event, summary, actorId: ctx.userId || null };
    return this.repository.update(ctx, timeline.id, { entries: [...(timeline.entries || []), entry] });
  }

  async getFor(ctx, admissionId) {
    const timeline = await this.repository.findByAdmission(ctx, admissionId);
    return this.ensureFound(timeline, 'Admission timeline');
  }
}

module.exports = TimelineService;
