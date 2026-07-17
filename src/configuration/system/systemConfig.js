'use strict';

/**
 * System configuration — platform-wide settings that are the SAME for every
 * tenant (operator-owned). Sourced from env in real deployments; static
 * defaults here for Phase 0.
 *
 * Contrast with `configuration/school/` (per-tenant, admin-owned) and
 * `configuration/feature-flags/` (per-tenant/per-cohort toggles).
 */
const systemConfig = Object.freeze({
  api: {
    defaultPageSize: 20,
    maxPageSize: 100,
    responseEnvelope: '{ success, message, data, meta }',
  },
  platform: {
    name: 'Vidya Hive',
    multiTenant: true,
    tenantKeys: ['schoolId', 'campusId', 'academicYearId'],
  },
  // Future: rate limits, provider credentials references, region, etc.
});

module.exports = { systemConfig };
