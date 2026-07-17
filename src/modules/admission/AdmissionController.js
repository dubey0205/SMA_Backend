'use strict';

const { ok, paginated } = require('../../shared/http/ApiResponse');
const { parseAdmitStudentDto } = require('./dto/AdmitStudentDto');

/**
 * AdmissionController — thin HTTP adapter. It ONLY: reads req.context + input,
 * calls the service, and formats the standard envelope. It never touches data
 * or business rules (that's the service) and never touches storage (that's the
 * repository). Errors are thrown and handled by the global error middleware.
 *
 * Built as a factory so the service is injected (no module-level singletons,
 * no circular deps, fully testable).
 *
 * @param {{ service: import('./AdmissionService') }} deps
 */
function createAdmissionController({ service }) {
  return {
    async list(req, res, next) {
      try {
        const { items, total, page, limit } = await service.listStudents(req.context, req.query);
        res.json(paginated(items, { page, limit, total, message: 'Students fetched' }));
      } catch (err) {
        next(err);
      }
    },

    async getOne(req, res, next) {
      try {
        const student = await service.getStudent(req.context, req.params.id);
        res.json(ok(student, { message: 'Student fetched' }));
      } catch (err) {
        next(err);
      }
    },

    async admit(req, res, next) {
      try {
        const dto = parseAdmitStudentDto(req.body);
        const student = await service.admitStudent(req.context, dto);
        res.status(201).json(ok(student, { message: 'Student admitted' }));
      } catch (err) {
        next(err);
      }
    },
  };
}

module.exports = { createAdmissionController };
