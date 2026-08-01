'use strict';

const { rules, validateOrThrow } = require('../../../shared/validation/Validator');
const { SupportDimension, InterventionType, ReviewOutcome, Sentiment } = require('../entities');

const evidenceList = () => (v) => {
  if (v === undefined) return { value: [] };
  if (Array.isArray(v) && v.every((e) => e && typeof e === 'object')) return { value: v };
  return { error: 'must be a list of evidence items' };
};

const optionalBool = () => (v) =>
  v === undefined || typeof v === 'boolean' ? { value: Boolean(v) } : { error: 'must be true or false' };

const parseOpenCaseDto = (body) =>
  validateOrThrow(
    {
      studentId: [rules.required(), rules.string(), rules.trim()],
      studentName: [rules.required(), rules.string(), rules.trim()],
      grade: [rules.string(), rules.trim()],
      section: [rules.string(), rules.trim()],
      dimension: [rules.required(), rules.string(), rules.trim(), rules.lowercase(), rules.oneOf(Object.values(SupportDimension))],
      concern: [rules.required(), rules.string(), rules.trim()],
      evidence: [evidenceList()],
      linkedFlagId: [rules.string(), rules.trim()],
    },
    body,
  );

const parseProposePlanDto = (body) =>
  validateOrThrow(
    {
      type: [rules.required(), rules.string(), rules.trim(), rules.lowercase(), rules.oneOf(Object.values(InterventionType))],
      owner: [rules.string(), rules.trim()],
      steps: [rules.string(), rules.trim()],
      reviewInDays: [rules.number()],
    },
    body,
  );

const parseReviewDto = (body) =>
  validateOrThrow(
    {
      outcome: [rules.required(), rules.string(), rules.trim(), rules.lowercase(), rules.oneOf(Object.values(ReviewOutcome))],
      note: [rules.string(), rules.trim()],
    },
    body,
  );

const parseNoteDto = (body) => validateOrThrow({ note: [rules.required(), rules.string(), rules.trim()] }, body);
const parseReasonDto = (body) => validateOrThrow({ reason: [rules.string(), rules.trim()] }, body);
const parseNoteOptDto = (body) => validateOrThrow({ note: [rules.string(), rules.trim()] }, body);
const parseExtendDto = (body) => validateOrThrow({ reviewInDays: [rules.number()] }, body);

const parseObservationDto = (body) =>
  validateOrThrow(
    {
      studentId: [rules.required(), rules.string(), rules.trim()],
      studentName: [rules.required(), rules.string(), rules.trim()],
      category: [rules.required(), rules.string(), rules.trim()],
      note: [rules.required(), rules.string(), rules.trim()],
      sentiment: [rules.string(), rules.trim(), rules.lowercase(), rules.oneOf(Object.values(Sentiment))],
      sensitive: [optionalBool()],
    },
    body,
  );

module.exports = {
  parseOpenCaseDto, parseProposePlanDto, parseReviewDto, parseNoteDto,
  parseReasonDto, parseNoteOptDto, parseExtendDto, parseObservationDto,
};
