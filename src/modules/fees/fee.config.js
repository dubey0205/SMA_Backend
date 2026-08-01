'use strict';

/**
 * Fee Relationship configuration — POLICY IS DATA (D-010, FD-005).
 *
 * Every cadence and threshold below is School-configurable: the docs fix none of
 * them (see DOMAIN-COVERAGE BR-Risk 12 — reminder cadence, grace, and escalation
 * point are all "the School's"). These are demo defaults, chosen to be sensible
 * and gentle, not platform policy.
 */

const { DEMO_SCHOOL_ID } = require('../../shared/constants');

/**
 * @typedef {Object} FeeConfig
 * @property {string} currency
 * @property {number} termFeeAmount
 * @property {number} followUpAfterDays  - reminder unanswered this long → follow-up is appropriate
 * @property {Object} escalation         - when to suggest escalation to the Principal
 * @property {Object} concession         - allowed concession kinds + rules (FD-005/BR-8)
 * @property {Object} attention
 */
const DEMO_FEE_CONFIG = Object.freeze({
  currency: 'INR',
  termFeeAmount: 45000,

  // A gentle reminder is appropriate once a fee is past its due date and none has
  // been sent yet; a personal follow-up after a reminder has gone unanswered.
  followUpAfterDays: 7,

  escalation: {
    suggestAfterFollowUpDays: 7,   // follow-up unresolved this long → suggest escalation
    suggestAboveOutstanding: 40000, // a large balance is worth a leadership conversation
  },

  // FD-005 / BR-8: concessions REDUCE only and require the Principal's approval;
  // the Accountant proposes. Which kinds a School offers is configuration.
  concession: {
    types: ['waiver', 'installment_plan', 'extension'],
    requiresPrincipalApproval: true,
    maxWaiverPercent: 100,
  },

  attention: { recentActivityLimit: 15 },
});

class FeeConfigProvider {
  constructor(configBySchool = { [DEMO_SCHOOL_ID]: DEMO_FEE_CONFIG }) {
    this._configBySchool = configBySchool;
  }

  /**
   * @param {import('../../shared/context/RequestContext').RequestContext} ctx
   * @returns {FeeConfig|null}
   */
  forTenant(ctx) {
    return this._configBySchool[ctx.schoolId] || null;
  }
}

module.exports = { FeeConfigProvider, DEMO_FEE_CONFIG };
