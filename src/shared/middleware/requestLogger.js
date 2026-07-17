'use strict';

const { logger } = require('../logging/logger');
const { newId } = require('../utils/id');

/**
 * Request logging + correlation middleware.
 *
 * Assigns/propagates a requestId, attaches a context-carrying child logger to
 * `req.log`, and logs completion with status + duration. Runs first so every
 * downstream log line is correlated to the request.
 */
function requestLogger(req, res, next) {
  const requestId = req.headers['x-request-id'] || newId();
  req.requestId = requestId;
  req.log = logger.child({ requestId, method: req.method, path: req.path });

  const startedAt = Date.now();
  res.on('finish', () => {
    req.log.info('request.completed', {
      status: res.statusCode,
      durationMs: Date.now() - startedAt,
      schoolId: req.context?.schoolId || null,
      userId: req.context?.userId || null,
    });
  });

  next();
}

module.exports = { requestLogger };
