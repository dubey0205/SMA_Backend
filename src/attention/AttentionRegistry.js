'use strict';

/**
 * AttentionRegistry — the extension point for the attention dashboard.
 *
 * Each workflow module contributes an "attention provider": something that can
 * answer, for a given request context, what in *its* domain needs a human's
 * attention. The registry aggregates them, so adding Attendance or Fees later
 * means registering one more provider — **no change to the dashboard, the API,
 * or the frontend**.
 *
 * A provider is `{ source, collect(ctx, now) }` returning
 * `{ source, cards[], activity[], totals{} }`.
 */
const URGENCY_RANK = { critical: 0, high: 1, normal: 2, info: 3 };

class AttentionRegistry {
  constructor({ logger } = {}) {
    this._providers = [];
    this.logger = logger;
  }

  /** @param {{ source: string, collect: Function }} provider */
  register(provider) {
    if (!provider || typeof provider.collect !== 'function') {
      throw new Error('An attention provider must expose collect(ctx, now)');
    }
    this._providers.push(provider);
    return this;
  }

  sources() {
    return this._providers.map((p) => p.source);
  }

  /**
   * Collect from every provider and merge into one prioritised view.
   * A failing provider must never take down the dashboard.
   */
  async collect(ctx, now = new Date()) {
    const results = await Promise.all(
      this._providers.map(async (p) => {
        try {
          return await p.collect(ctx, now);
        } catch (error) {
          this.logger?.warn('attention.provider.failed', { source: p.source, error: error.message });
          return null;
        }
      }),
    );

    const ok = results.filter(Boolean);
    const cards = ok.flatMap((r) => (r.cards || []).map((c) => ({ ...c, source: r.source })));
    const activity = ok
      .flatMap((r) => (r.activity || []).map((a) => ({ ...a, source: r.source })))
      .sort((a, b) => String(b.at).localeCompare(String(a.at)));

    cards.sort((a, b) =>
      URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] ||
      Number(b.actionRequired) - Number(a.actionRequired) ||
      b.count - a.count);

    return {
      generatedAt: now.toISOString(),
      sources: ok.map((r) => r.source),
      actionRequiredTotal: cards.filter((c) => c.actionRequired).reduce((sum, c) => sum + c.count, 0),
      cards,
      activity,
      totals: Object.assign({}, ...ok.map((r) => r.totals || {})),
    };
  }
}

module.exports = AttentionRegistry;
