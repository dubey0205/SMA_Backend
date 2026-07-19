'use strict';

/**
 * Admission configuration — POLICY IS DATA, NEVER CODE.
 *
 * FD-004: assessment requirements are configurable by School policy and must
 * never be hardcoded by grade. FD-005: refund policy is configurable. FD-003:
 * whether a token payment is required (and its amount) is School configuration.
 *
 * The values below are **demo-tenant configuration**, not platform policy. A
 * real School supplies its own. The module never assumes a default policy: if a
 * School has no admission configuration, admission cannot start.
 */

const { DEMO_SCHOOL_ID } = require('../../shared/constants');

/**
 * @typedef {Object} AdmissionConfig
 * @property {Record<string, number>} seatCapacity       - seats per grade, per academic year
 * @property {string[]} assessmentRequiredForGrades      - FD-004: data, not code
 * @property {number} tokenAmount                        - FD-003: 0 = no token payment required
 * @property {number} admissionFeeAmount
 * @property {number} offerValidityDays
 * @property {string[]} requiredDocuments                - FD-007: each gets its own lifecycle
 * @property {{ configured: boolean }} refundPolicy      - FD-005: School-defined; platform only runs the workflow
 */

/** Demo-tenant admission configuration (seeded, replaceable per School). */
const DEMO_ADMISSION_CONFIG = Object.freeze({
  /**
   * Seats per grade. Every grade the school actually admits into must appear
   * here — an unlisted grade is refused at seat reservation.
   * Grade '5' is intentionally tiny so seat scarcity can be demonstrated.
   */
  seatCapacity: {
    '1': 30, '2': 30, '3': 30, '4': 30,
    '5': 2,
    '6': 30, '7': 30, '8': 25, '9': 25,
    '10': 25, '11': 20, '12': 20,
  },
  /** Sections per grade. Class allocation fills the least-populated section. */
  sections: {
    '1': ['A', 'B'], '2': ['A', 'B'], '3': ['A', 'B'], '4': ['A', 'B'],
    '5': ['A', 'B'],
    '6': ['A', 'B'], '7': ['A', 'B'], '8': ['A'], '9': ['A', 'B'],
    '10': ['A', 'B'], '11': ['A'], '12': ['A'],
  },
  assessmentRequiredForGrades: ['5'],
  tokenAmount: 5000,
  admissionFeeAmount: 45000,
  offerValidityDays: 7,
  requiredDocuments: ['birth_certificate', 'photo'],
  refundPolicy: { configured: false }, // School has not defined one yet (FD-005)

  /**
   * Attention thresholds — DISPLAY configuration for the Principal's dashboard
   * (how soon is "soon", how long is "too long"). These are presentation
   * settings, NOT business policy: nothing in the workflow behaves differently
   * because of them.
   */
  attention: {
    offerExpiringWithinDays: 3,
    decisionOverdueAfterDays: 3,
    seatHeldOverdueAfterDays: 5,
    recentActivityLimit: 15,
  },
});

/**
 * AdmissionConfigProvider — resolves the admission configuration for a tenant.
 * Kept behind a tiny provider so a School-settings store can replace it later
 * without touching any service.
 */
class AdmissionConfigProvider {
  constructor(configBySchool = { [DEMO_SCHOOL_ID]: DEMO_ADMISSION_CONFIG }) {
    this._configBySchool = configBySchool;
  }

  /**
   * @param {import('../../shared/context/RequestContext').RequestContext} ctx
   * @returns {AdmissionConfig|null} null when the School has not configured admissions
   */
  forTenant(ctx) {
    return this._configBySchool[ctx.schoolId] || null;
  }
}

module.exports = { AdmissionConfigProvider, DEMO_ADMISSION_CONFIG };
