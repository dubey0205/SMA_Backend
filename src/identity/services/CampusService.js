'use strict';

const CrudReadService = require('./CrudReadService');

/** CampusService — read access to the Campuses of the current School. */
class CampusService extends CrudReadService {
  constructor({ repository, logger }) {
    super({ repository, entityName: 'Campus', searchFields: ['name', 'code'], logger });
  }
}

module.exports = CampusService;
