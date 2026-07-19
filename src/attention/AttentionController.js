'use strict';

const BaseController = require('../shared/http/BaseController');

/**
 * AttentionController — thin adapter over the attention registry.
 *
 * The entire attention view (which cards, their urgency, their ordering) is
 * computed in the backend; this controller only formats the envelope. The
 * frontend never calculates workflow state.
 */
class AttentionController extends BaseController {
  /** @param {{ registry: import('./AttentionRegistry') }} deps */
  constructor({ registry }) {
    super();
    this.registry = registry;
    this.getPrincipalAttention = this.handler(this.getPrincipalAttention);
  }

  /** "What needs my attention right now?" for the current tenant. */
  async getPrincipalAttention(req, res) {
    const attention = await this.registry.collect(req.context);
    this.ok(res, attention, 'Attention items');
  }
}

module.exports = AttentionController;
