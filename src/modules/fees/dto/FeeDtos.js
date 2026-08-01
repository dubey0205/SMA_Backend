'use strict';

const { rules, validateOrThrow } = require('../../../shared/validation/Validator');
const { ConcessionType } = require('../entities');

/** A concession value: a number (waiver %/installments) or a string (extension date). */
const concessionValue = () => (v) =>
  (typeof v === 'number' || (typeof v === 'string' && v.trim() !== ''))
    ? { value: v }
    : { error: 'must be a percentage/number or a date' };

const parseRaiseFeesDto = (body) =>
  validateOrThrow(
    {
      studentId: [rules.required(), rules.string(), rules.trim()],
      studentName: [rules.required(), rules.string(), rules.trim()],
      grade: [rules.string(), rules.trim()],
      section: [rules.string(), rules.trim()],
      guardianUserId: [rules.required(), rules.string(), rules.trim()],
      guardianName: [rules.string(), rules.trim()],
      term: [rules.required(), rules.string(), rules.trim()],
      dueDate: [rules.required(), rules.string(), rules.trim()],
      feeAmount: [rules.number()],
    },
    body,
  );

const parseProposeConcessionDto = (body) =>
  validateOrThrow(
    {
      type: [rules.required(), rules.string(), rules.trim(), rules.lowercase(), rules.oneOf(Object.values(ConcessionType))],
      value: [concessionValue()],
      note: [rules.string(), rules.trim()],
    },
    body,
  );

const parseEscalateDto = (body) => validateOrThrow({ note: [rules.string(), rules.trim()] }, body);
const parseApproveDto = (body) => validateOrThrow({ reason: [rules.string(), rules.trim()] }, body);

const parsePaymentDto = (body) =>
  validateOrThrow(
    {
      amount: [rules.required(), rules.number()],
      method: [rules.string(), rules.trim()],
      reference: [rules.string(), rules.trim()],
    },
    body,
  );

module.exports = {
  parseRaiseFeesDto, parseProposeConcessionDto, parseEscalateDto, parseApproveDto, parsePaymentDto,
};
