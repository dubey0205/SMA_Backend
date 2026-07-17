'use strict';

/**
 * DecisionEngine — SKELETON of the recommendation / decision-support layer.
 *
 * Product philosophy: software recommends, humans decide. This layer will turn
 * signals (attendance, fees, academics, welfare) into suggested actions surfaced
 * on each role's "what needs my attention today?" screen. It stays strictly
 * separate from the deterministic WorkflowEngine — this one only *recommends*.
 *
 * Phase (this build): the seam exists and is wired into the container, but no
 * rules are implemented. `evaluate()` safely returns an empty recommendation
 * list, gated by the `decisionEngine` feature flag.
 */
class DecisionEngine {
  /**
   * @param {object} deps
   * @param {import('../shared/logging/logger').Logger} [deps.logger]
   * @param {() => boolean} [deps.enabled]
   */
  constructor({ logger, enabled } = {}) {
    this.logger = logger;
    this.enabled = enabled || (() => false);
    /** @type {Array<{ id: string, evaluate: Function }>} */
    this._rules = [];
  }

  /** Register a rule set (future). Each rule: (context, signals) => recommendations[] */
  registerRule(rule) {
    this._rules.push(rule);
    return this;
  }

  /**
   * Produce recommendations for a context. Skeleton: returns [] until enabled and
   * rules exist. Never throws — absence of recommendations is a valid answer.
   * @returns {Array<object>}
   */
  // eslint-disable-next-line no-unused-vars
  evaluate(context, signals = {}) {
    if (!this.enabled() || this._rules.length === 0) return [];
    return this._rules.flatMap((rule) => {
      try {
        return rule.evaluate(context, signals) || [];
      } catch (err) {
        this.logger?.warn('decision.rule.failed', { rule: rule.id, error: err.message });
        return [];
      }
    });
  }
}

module.exports = DecisionEngine;
