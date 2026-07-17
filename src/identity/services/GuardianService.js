'use strict';

const CrudReadService = require('./CrudReadService');

/** GuardianService — read access to Guardians for the current School. */
class GuardianService extends CrudReadService {
  constructor({ repository, logger }) {
    super({ repository, entityName: 'Guardian', searchFields: ['firstName', 'lastName', 'email', 'phone'], logger });
  }
}

module.exports = GuardianService;
