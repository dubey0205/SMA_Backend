'use strict';

const CrudReadService = require('./CrudReadService');

/**
 * SchoolService — business logic for the School (tenant root). Read-only in the
 * identity foundation; School configuration mutation arrives in a later phase.
 */
class SchoolService extends CrudReadService {
  constructor({ repository, logger }) {
    super({ repository, entityName: 'School', searchFields: ['name', 'code'], logger });
  }

  /** The current tenant's School (from context). */
  async current(ctx) {
    return this.getById(ctx, ctx.schoolId);
  }
}

module.exports = SchoolService;
