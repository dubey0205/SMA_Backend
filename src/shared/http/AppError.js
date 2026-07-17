'use strict';

/**
 * Typed application error. Services throw these; the global error middleware
 * renders them into the standard {success,message,data,meta} envelope with the
 * right HTTP status. Keeps controllers free of try/catch boilerplate.
 */
class AppError extends Error {
  /**
   * @param {string} message
   * @param {number} [statusCode=400]
   * @param {string} [code]
   * @param {unknown} [details]
   */
  constructor(message, statusCode = 400, code = 'BAD_REQUEST', details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }

  static notFound(entity = 'Resource') {
    return new AppError(`${entity} not found`, 404, 'NOT_FOUND');
  }

  static unauthorized(message = 'Unauthorized') {
    return new AppError(message, 401, 'UNAUTHORIZED');
  }

  static forbidden(message = 'Forbidden') {
    return new AppError(message, 403, 'FORBIDDEN');
  }

  /** Thrown when a request reaches a service without a tenant context. */
  static missingTenant() {
    return new AppError('Request is missing a schoolId (tenant context)', 400, 'MISSING_TENANT');
  }
}

module.exports = AppError;
