'use strict';

/**
 * API versioning.
 *
 * All routes mount under a version prefix (e.g. /api/v1) so future breaking
 * changes ship as /api/v2 without disturbing existing clients. The current
 * version is the single source of truth used by the app when mounting routers.
 */
const API_VERSION = 'v1';
const API_PREFIX = `/api/${API_VERSION}`;

module.exports = { API_VERSION, API_PREFIX };
