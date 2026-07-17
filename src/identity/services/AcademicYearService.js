'use strict';

const CrudReadService = require('./CrudReadService');

/** AcademicYearService — read access to Academic Years; resolves the current one. */
class AcademicYearService extends CrudReadService {
  constructor({ repository, logger }) {
    super({ repository, entityName: 'Academic Year', searchFields: ['label'], logger });
  }

  /** The School's current Academic Year, if one is marked current. */
  async current(ctx) {
    const { items } = await this.repository.list(ctx, { limit: 1000 });
    return items.find((y) => y.isCurrent) || null;
  }
}

module.exports = AcademicYearService;
