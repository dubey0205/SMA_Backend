'use strict';

const BaseService = require('../../shared/service/BaseService');

/**
 * CrudReadService — shared read behaviour for identity services.
 *
 * The identity foundation exposes read access to its entities; business
 * mutations belong to future workflows. Each entity service extends this to get
 * tenant-scoped `list` and `getById` for free, then adds entity-specific logic.
 * Keeps every service thin while preserving Controller → Service → Repository.
 *
 * @template T
 */
class CrudReadService extends BaseService {
  /**
   * @param {object} deps
   * @param {import('../../repositories/interfaces/IRepository')} deps.repository
   * @param {string} deps.entityName
   * @param {string[]} [deps.searchFields]
   * @param {import('../../shared/logging/logger').Logger} [deps.logger]
   */
  constructor({ repository, entityName, searchFields, logger }) {
    super({ logger });
    this.repository = repository;
    this.entityName = entityName;
    this.searchFields = searchFields || [];
  }

  async list(ctx, query = {}) {
    return this.repository.list(ctx, { ...query, searchFields: this.searchFields });
  }

  async getById(ctx, id) {
    const entity = await this.repository.findById(ctx, id);
    return this.ensureFound(entity, this.entityName);
  }
}

module.exports = CrudReadService;
