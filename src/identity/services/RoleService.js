'use strict';

const CrudReadService = require('./CrudReadService');

/**
 * RoleService — read access to Roles and resolution of a role's effective
 * permission set. The School Context resolver uses `resolvePermissions` to
 * attach permissions to every request.
 */
class RoleService extends CrudReadService {
  constructor({ repository, logger }) {
    super({ repository, entityName: 'Role', searchFields: ['key', 'label'], logger });
  }

  /** Find a Role by its canonical key (e.g. 'teacher') within the tenant. */
  async getByKey(ctx, key) {
    const { items } = await this.repository.list(ctx, { limit: 1000 });
    return items.find((r) => r.key === key) || null;
  }

  /**
   * The effective permission keys for a role key. Returns the stored grant list
   * (which may be ['all']). Empty array if the role is unknown.
   * @returns {Promise<string[]>}
   */
  async resolvePermissions(ctx, roleKey) {
    const role = await this.getByKey(ctx, roleKey);
    return role ? role.permissions || [] : [];
  }
}

module.exports = RoleService;
