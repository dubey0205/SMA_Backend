'use strict';

const AppError = require('../../../shared/http/AppError');

/**
 * DTOs are the validated boundary between the wire and the service. Controllers
 * build a DTO from `req.body`; services receive only trusted, shaped data.
 *
 * @typedef {Object} AdmitStudentDto
 * @property {string} firstName
 * @property {string} lastName
 * @property {string} email
 * @property {string} studentId
 * @property {string} grade
 * @property {string} section
 * @property {string=} parentId
 * @property {string=} dateOfBirth
 */

/**
 * Validate + build an AdmitStudentDto. Throws AppError(422) on invalid input.
 * @param {object} body
 * @returns {AdmitStudentDto}
 */
function parseAdmitStudentDto(body = {}) {
  const required = ['firstName', 'lastName', 'studentId', 'grade', 'section'];
  const missing = required.filter((k) => !body[k] || String(body[k]).trim() === '');
  if (missing.length) {
    throw new AppError('Validation failed', 422, 'VALIDATION_ERROR', { missing });
  }
  return {
    firstName: String(body.firstName).trim(),
    lastName: String(body.lastName).trim(),
    email: body.email ? String(body.email).trim().toLowerCase() : '',
    studentId: String(body.studentId).trim(),
    grade: String(body.grade).trim(),
    section: String(body.section).trim(),
    parentId: body.parentId ? String(body.parentId) : undefined,
    dateOfBirth: body.dateOfBirth ? String(body.dateOfBirth) : undefined,
  };
}

module.exports = { parseAdmitStudentDto };
