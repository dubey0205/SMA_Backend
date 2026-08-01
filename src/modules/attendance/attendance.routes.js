'use strict';

const express = require('express');
const { requireTenant } = require('../../shared/middleware/tenantContext');
const { requirePermission } = require('../../identity/authorization/requirePermission');

/**
 * Attendance routes — workflow-oriented. Every route dispatches one business
 * command or reads the register. Marking is gated by `mark_attendance` (Teacher,
 * Admin); reads by `view_attendance` (Teacher, Principal, Admin).
 */
function createAttendanceRouter({ controller, requireAuth, authorizationService }) {
  const router = express.Router();
  router.use(requireTenant);

  const canMark = [requireAuth, requirePermission(authorizationService, 'mark_attendance')];
  const canView = [requireAuth, requirePermission(authorizationService, 'view_attendance')];

  // Teacher's day — the sections due today and their status.
  router.get('/today', ...canView, controller.today);

  // Workflow commands.
  router.post('/sessions/open', ...canMark, controller.openSession);
  router.post('/sessions/:sessionId/mark', ...canMark, controller.mark);
  router.post('/sessions/:sessionId/submit', ...canMark, controller.submit);

  // Read a register.
  router.get('/sessions/:sessionId', ...canView, controller.getSession);

  return router;
}

module.exports = { createAttendanceRouter };
