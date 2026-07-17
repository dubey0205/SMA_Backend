'use strict';

const AppError = require('../http/AppError');

/** 404 handler — unknown route → standard envelope. */
function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    data: null,
    meta: { code: 'ROUTE_NOT_FOUND' },
  });
}

/** Global error middleware — renders AppError (and unknowns) into the envelope. */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  const isApp = err instanceof AppError || err.isOperational;
  const statusCode = err.statusCode || 500;
  if (!isApp) {
    // Unexpected error — log for diagnostics.
    console.error('[unhandled]', err.stack || err);
  }
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    data: null,
    meta: {
      code: err.code || (statusCode === 500 ? 'INTERNAL_ERROR' : 'ERROR'),
      ...(err.details ? { details: err.details } : {}),
      requestId: req.context?.requestId || null,
    },
  });
}

module.exports = { notFoundHandler, errorHandler };
