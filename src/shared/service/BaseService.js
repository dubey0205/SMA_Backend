'use strict';

const AppError = require('../http/AppError');

/**
 * BaseService — shared business-logic behaviour.
 *
 * Services extend this. It provides small guards used everywhere so services
 * stay focused on business rules. A service depends only on injected
 * collaborators (repositories via their interfaces, event bus, etc.) — never on
 * transport or storage details.
 */
class BaseService {
  /**
   * @param {{ logger?: import('../logging/logger').Logger }} [deps]
   */
  constructor(deps = {}) {
    this.logger = deps.logger;
  }

  /** Return the entity or throw a 404. */
  ensureFound(entity, name = 'Resource') {
    if (!entity) throw AppError.notFound(name);
    return entity;
  }

  /** Assert a business precondition or throw a 400/parameterised error. */
  ensure(condition, message, statusCode = 400, code = 'PRECONDITION_FAILED') {
    if (!condition) throw new AppError(message, statusCode, code);
  }
}

module.exports = BaseService;
