'use strict';

/**
 * The single API response envelope for the whole platform.
 *
 * Every endpoint returns exactly this shape:
 *   { success, message, data, meta }
 *
 * `meta` carries pagination, timing and tenant echo. Controllers never build
 * ad-hoc response objects — they call these helpers, so the contract stays
 * uniform across all modules (see API standard in ARCHITECTURE.md).
 */

/**
 * @template T
 * @param {T} data
 * @param {{ message?: string, meta?: object }} [opts]
 */
function ok(data, opts = {}) {
  return {
    success: true,
    message: opts.message || 'OK',
    data: data ?? null,
    meta: opts.meta || {},
  };
}

/**
 * Paginated success envelope.
 * @template T
 * @param {T[]} items
 * @param {{ page: number, limit: number, total: number, message?: string, meta?: object }} p
 */
function paginated(items, p) {
  const totalPages = p.limit > 0 ? Math.ceil(p.total / p.limit) : 0;
  return {
    success: true,
    message: p.message || 'OK',
    data: items,
    meta: {
      ...(p.meta || {}),
      pagination: {
        page: p.page,
        limit: p.limit,
        total: p.total,
        totalPages,
        hasNext: p.page < totalPages,
        hasPrev: p.page > 1,
      },
    },
  };
}

/**
 * Failure envelope. Prefer throwing an AppError and letting the error
 * middleware format it; this helper exists for explicit branches.
 * @param {string} message
 * @param {{ code?: string, details?: unknown, meta?: object }} [opts]
 */
function fail(message, opts = {}) {
  return {
    success: false,
    message,
    data: null,
    meta: {
      ...(opts.meta || {}),
      ...(opts.code ? { code: opts.code } : {}),
      ...(opts.details ? { details: opts.details } : {}),
    },
  };
}

module.exports = { ok, paginated, fail };
