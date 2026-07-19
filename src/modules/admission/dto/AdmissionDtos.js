'use strict';

const { rules, validateOrThrow } = require('../../../shared/validation/Validator');
const { GuardianRelationship } = require('../../../domain/enums');

/**
 * Admission DTOs — the validated boundary between the wire and the services.
 *
 * Controllers build a DTO; services receive only trusted, shaped data. All
 * validation failures surface as 422 with per-field messages.
 */

/** Custom rule: a non-empty array of strings. */
const stringArray = () => (v) =>
  v === undefined || (Array.isArray(v) && v.every((i) => typeof i === 'string'))
    ? { value: v }
    : { error: 'must be a list of text values' };

/** Custom rule: an object with a numeric `amount` and a text `reference`. */
const paymentObject = () => (v) => {
  if (v === undefined) return { value: v };
  if (v && typeof v === 'object' && typeof v.amount === 'number' && typeof v.reference === 'string') {
    return { value: v };
  }
  return { error: 'must include a numeric amount and a reference' };
};

const parseCreateEnquiryDto = (body) =>
  validateOrThrow(
    {
      firstName: [rules.required(), rules.string(), rules.trim(), rules.maxLength(50)],
      lastName: [rules.required(), rules.string(), rules.trim(), rules.maxLength(50)],
      dateOfBirth: [rules.required(), rules.string(), rules.trim()],
      gradeApplyingFor: [rules.required(), rules.string(), rules.trim()],
      guardianFirstName: [rules.required(), rules.string(), rules.trim()],
      guardianLastName: [rules.required(), rules.string(), rules.trim()],
      guardianEmail: [rules.required(), rules.string(), rules.trim(), rules.lowercase(), rules.email()],
      guardianPhone: [rules.string(), rules.trim()],
      // FD-001: the relationship describes the Guardian↔Student link.
      guardianRelationship: [rules.required(), rules.string(), rules.trim(), rules.lowercase(), rules.oneOf(Object.values(GuardianRelationship))],
      source: [rules.string(), rules.trim()],
    },
    body,
  );

const parseSubmitApplicationDto = (body) =>
  validateOrThrow({ documents: [stringArray()] }, body);

const parseScheduleAssessmentDto = (body) =>
  validateOrThrow({ scheduledAt: [rules.required(), rules.string(), rules.trim()] }, body);

const parseEvaluateAssessmentDto = (body) =>
  validateOrThrow(
    {
      outcome: [rules.required(), rules.string(), rules.trim(), rules.lowercase(), rules.oneOf(['recommended', 'not_recommended', 'hold'])],
      score: [rules.number()],
    },
    body,
  );

const parseAcceptOfferDto = (body) =>
  validateOrThrow({ tokenPayment: [paymentObject()] }, body);

const parseReceivePaymentDto = (body) =>
  validateOrThrow(
    {
      amount: [rules.required(), rules.number()],
      reference: [rules.required(), rules.string(), rules.trim()],
    },
    body,
  );

module.exports = {
  parseCreateEnquiryDto,
  parseSubmitApplicationDto,
  parseScheduleAssessmentDto,
  parseEvaluateAssessmentDto,
  parseAcceptOfferDto,
  parseReceivePaymentDto,
};
