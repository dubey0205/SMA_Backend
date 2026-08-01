'use strict';

const express = require('express');
const { requireTenant } = require('../../shared/middleware/tenantContext');
const { requirePermission } = require('../../identity/authorization/requirePermission');

/**
 * Fee Relationship routes — workflow-oriented. Each route is one relationship
 * decision. The locked split is honoured: the Accountant manages the relationship
 * and PROPOSES concessions (`manage_fees`); only the Principal APPROVES them
 * (`approve_concession`, BR-8). A Guardian sees only their own relationships.
 */
function createFeeRouter({ controller, requireAuth, authorizationService }) {
  const router = express.Router();
  router.use(requireTenant);

  const canManage = [requireAuth, requirePermission(authorizationService, 'manage_fees')];
  const canApprove = [requireAuth, requirePermission(authorizationService, 'approve_concession')];
  const canView = [requireAuth, requirePermission(authorizationService, 'view_fees')];

  // Reads
  router.get('/worklist', ...canView, controller.worklist);
  router.get('/guardian', requireAuth, controller.guardianView); // a family's own relationships
  router.get('/relationships/:id', ...canView, controller.getRelationship);

  // Accountant-driven postures
  router.post('/relationships', ...canManage, controller.raise);
  router.post('/relationships/:id/remind', ...canManage, controller.remind);
  router.post('/relationships/:id/follow-up', ...canManage, controller.followUp);
  router.post('/relationships/:id/propose-concession', ...canManage, controller.propose);
  router.post('/relationships/:id/escalate', ...canManage, controller.escalate);
  router.post('/relationships/:id/payment', ...canManage, controller.payment);

  // Principal-only decisions (BR-8)
  router.post('/relationships/:id/approve-concession', ...canApprove, controller.approve);
  router.post('/relationships/:id/decline-concession', ...canApprove, controller.decline);

  return router;
}

module.exports = { createFeeRouter };
