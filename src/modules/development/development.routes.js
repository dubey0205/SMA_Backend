'use strict';

const express = require('express');
const { requireTenant } = require('../../shared/middleware/tenantContext');
const { requirePermission } = require('../../identity/authorization/requirePermission');

/**
 * Student Development routes — workflow-oriented. The locked human-decides gate is
 * honoured: the Teacher opens/owns cases and proposes plans (`manage_development`);
 * only the Principal APPROVES a plan (`approve_intervention`) — nothing acts on a
 * child before that approval. Reads are `view_development`.
 */
function createDevelopmentRouter({ controller, requireAuth, authorizationService }) {
  const router = express.Router();
  router.use(requireTenant);

  const canManage = [requireAuth, requirePermission(authorizationService, 'manage_development')];
  const canApprove = [requireAuth, requirePermission(authorizationService, 'approve_intervention')];
  const canView = [requireAuth, requirePermission(authorizationService, 'view_development')];

  // Reads
  router.get('/worklist', ...canView, controller.worklist);
  router.get('/cases/:id', ...canView, controller.getCase);
  router.get('/students/:studentId/profile', ...canView, controller.studentProfile);

  // Teacher-owned case flow
  router.post('/cases', ...canManage, controller.openCase);
  router.post('/cases/:id/plan', ...canManage, controller.proposePlan);
  router.post('/cases/:id/note', ...canManage, controller.addNote);
  router.post('/cases/:id/review', ...canManage, controller.recordReview);
  router.post('/cases/:id/recognise', ...canManage, controller.recognise);
  router.post('/cases/:id/extend', ...canManage, controller.extendReview);
  router.post('/cases/:id/escalate', ...canManage, controller.escalate);
  router.post('/cases/:id/close', ...canManage, controller.closeCase);
  router.post('/observations', ...canManage, controller.recordObservation);

  // Principal-only approval gate
  router.post('/cases/:id/approve', ...canApprove, controller.approvePlan);
  router.post('/cases/:id/reject', ...canApprove, controller.rejectPlan);

  return router;
}

module.exports = { createDevelopmentRouter };
