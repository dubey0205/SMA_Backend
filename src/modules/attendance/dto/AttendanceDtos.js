'use strict';

const { rules, validateOrThrow } = require('../../../shared/validation/Validator');
const { AttendanceStatus } = require('../entities');

/**
 * Attendance DTOs — the validated boundary between the wire and the services.
 * Validation failures surface as 422 with per-field messages.
 */

/** A non-empty list of { studentId, status ∈ enum, note? }. */
const marksArray = () => (v) => {
  if (!Array.isArray(v) || v.length === 0) return { error: 'must be a non-empty list of marks' };
  const allowed = new Set(Object.values(AttendanceStatus));
  for (const m of v) {
    if (!m || typeof m.studentId !== 'string' || !m.studentId) return { error: 'each mark needs a studentId' };
    if (!allowed.has(m.status)) return { error: `each mark needs a status of ${[...allowed].join(', ')}` };
    if (m.note !== undefined && typeof m.note !== 'string') return { error: 'note must be text' };
  }
  return { value: v.map((m) => ({ studentId: m.studentId, status: m.status, note: m.note })) };
};

const parseOpenSessionDto = (body) =>
  validateOrThrow(
    {
      sectionId: [rules.required(), rules.string(), rules.trim()],
      date: [rules.string(), rules.trim()],
      sessionKey: [rules.string(), rules.trim()],
    },
    body,
  );

const parseMarkDto = (body) => validateOrThrow({ marks: [marksArray()] }, body);

module.exports = { parseOpenSessionDto, parseMarkDto };
