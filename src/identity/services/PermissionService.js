'use strict';

const CrudReadService = require('./CrudReadService');

/** PermissionService — read access to the permission catalogue for the School. */
class PermissionService extends CrudReadService {
  constructor({ repository, logger }) {
    super({ repository, entityName: 'Permission', searchFields: ['key', 'label', 'group'], logger });
  }
}

module.exports = PermissionService;
