'use strict';

const BaseService = require('../../../shared/service/BaseService');
const { nowIso } = require('../../../shared/utils/id');

/**
 * GrowthTimelineService — the per-student development journey (net-new, modelled
 * on FD-008's Admission Timeline). It tells the story of a student's growth:
 * concerns noted, plans made, actions taken, reviews, improvement, recognition.
 * A staff/family-facing narrative, distinct from the audit trail.
 */
class GrowthTimelineService extends BaseService {
  constructor({ repository, logger }) {
    super({ logger });
    this.repository = repository;
  }

  async ensureFor(ctx, studentId, studentName) {
    const existing = await this.repository.findByStudent(ctx, studentId);
    if (existing) return existing;
    return this.repository.create(ctx, { studentId, studentName, entries: [] });
  }

  /** Append one narrative entry. `kind` ∈ concern | action | progress | recognition. */
  async append(ctx, studentId, studentName, { event, summary, kind = 'action' }) {
    const timeline = await this.ensureFor(ctx, studentId, studentName);
    const entry = { at: nowIso(), event, summary, kind, actorId: ctx.userId || null };
    return this.repository.update(ctx, timeline.id, { entries: [...(timeline.entries || []), entry] });
  }

  async getFor(ctx, studentId) {
    return this.repository.findByStudent(ctx, studentId);
  }
}

module.exports = GrowthTimelineService;
