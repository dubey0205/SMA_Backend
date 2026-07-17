'use strict';

const AppError = require('../http/AppError');

/**
 * Validation framework — a tiny, dependency-free, declarative validator.
 *
 * Reusable across every module. A schema maps each field to an ordered list of
 * rules; each rule either transforms a value or returns an error message. This
 * is the single validation seam that DTOs use at the controller boundary, so
 * services only ever receive clean, shaped data.
 *
 * Usage:
 *   const schema = { name: [rules.required(), rules.string(), rules.maxLength(50)] };
 *   const value = validateOrThrow(schema, req.body);   // throws AppError(422) on failure
 */

/** Each rule: (value) => ({ value?, error? }). Transforms set `value`. */
const rules = {
  required: () => (v) => (v === undefined || v === null || v === '' ? { error: 'is required' } : { value: v }),
  string: () => (v) => (v === undefined || typeof v === 'string' ? { value: v } : { error: 'must be text' }),
  number: () => (v) => (v === undefined || (typeof v === 'number' && !Number.isNaN(v)) ? { value: v } : { error: 'must be a number' }),
  boolean: () => (v) => (v === undefined || typeof v === 'boolean' ? { value: v } : { error: 'must be true or false' }),
  trim: () => (v) => (typeof v === 'string' ? { value: v.trim() } : { value: v }),
  lowercase: () => (v) => (typeof v === 'string' ? { value: v.toLowerCase() } : { value: v }),
  minLength: (n) => (v) => (typeof v === 'string' && v.length < n ? { error: `must be at least ${n} characters` } : { value: v }),
  maxLength: (n) => (v) => (typeof v === 'string' && v.length > n ? { error: `must be at most ${n} characters` } : { value: v }),
  email: () => (v) => (v === undefined || /^\S+@\S+\.\S+$/.test(v) ? { value: v } : { error: 'must be a valid email' }),
  oneOf: (allowed) => (v) => (v === undefined || allowed.includes(v) ? { value: v } : { error: `must be one of: ${allowed.join(', ')}` }),
  uuid: () => (v) => (v === undefined || /^[0-9a-f-]{8,}$/i.test(String(v)) ? { value: v } : { error: 'must be a valid id' }),
};

/**
 * Validate `data` against `schema`.
 * @returns {{ valid: boolean, errors: Record<string,string[]>, value: object }}
 */
function validate(schema, data = {}) {
  const errors = {};
  const value = {};
  for (const [field, fieldRules] of Object.entries(schema)) {
    let current = data[field];
    const fieldErrors = [];
    for (const rule of fieldRules) {
      const result = rule(current);
      if (result.error) fieldErrors.push(`${field} ${result.error}`);
      else if ('value' in result) current = result.value;
    }
    if (fieldErrors.length) errors[field] = fieldErrors;
    if (current !== undefined) value[field] = current;
  }
  return { valid: Object.keys(errors).length === 0, errors, value };
}

/** Validate and throw AppError(422) with the collected errors on failure. */
function validateOrThrow(schema, data = {}) {
  const { valid, errors, value } = validate(schema, data);
  if (!valid) throw new AppError('Validation failed', 422, 'VALIDATION_ERROR', errors);
  return value;
}

module.exports = { rules, validate, validateOrThrow };
