'use strict';

const express = require('express');
const { requireTenant } = require('../shared/middleware/tenantContext');
const { requirePermission } = require('../identity/authorization/requirePermission');

/**
 * Attention routes. Read-only and operational: one endpoint answering
 * "what needs attention right now?" for the signed-in staff member's school.
 *
 * Guarded by `manage_admissions`, which the Principal and Admin hold today. When
 * further workflows contribute providers, this same endpoint serves them.
 */
function createAttentionRouter({ controller, requireAuth, authorizationService }) {
  const router = express.Router();
  router.use(requireTenant, requireAuth, requirePermission(authorizationService, 'manage_admissions'));

  router.get('/principal', controller.getPrincipalAttention);

  return router;
}

module.exports = { createAttentionRouter };
