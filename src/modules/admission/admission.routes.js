'use strict';

const express = require('express');
const { requireTenant } = require('../../shared/middleware/tenantContext');
const { requirePermission } = require('../../identity/authorization/requirePermission');

/**
 * Admission routes — **workflow-oriented only**. There are no CRUD endpoints:
 * every route dispatches one business command, or reads the journey.
 *
 * Access model:
 *  - Guardian-facing steps (enquiry, application, offer acceptance) are
 *    self-service and run before any account exists, so they require a tenant
 *    but not a session (matching the approved design).
 *  - Staff steps require an authenticated session and a specific permission.
 *
 * @param {object} deps
 * @param {import('./AdmissionController')} deps.controller
 * @param {Function} deps.requireAuth
 * @param {import('../../identity/authorization/AuthorizationService')} deps.authorizationService
 */
function createAdmissionRouter({ controller, requireAuth, authorizationService }) {
  const router = express.Router();
  router.use(requireTenant);

  const canManage = [requireAuth, requirePermission(authorizationService, 'manage_admissions')];
  const canDecide = [requireAuth, requirePermission(authorizationService, 'decide_admission')];
  const canRecordPayment = [requireAuth, requirePermission(authorizationService, 'record_admission_payment')];

  // Guardian self-service (no account exists yet)
  router.post('/enquiries', controller.createEnquiry);
  router.post('/:admissionId/application', controller.submitApplication);
  router.post('/:admissionId/offer/accept', controller.acceptOffer);

  // Staff-only workflow steps
  router.post('/:admissionId/assessment/schedule', ...canManage, controller.scheduleAssessment);
  router.post('/:admissionId/assessment/evaluate', ...canManage, controller.evaluateAssessment);
  router.post('/:admissionId/offer', ...canDecide, controller.generateOffer);
  router.post('/:admissionId/payment', ...canRecordPayment, controller.receivePayment);
  router.post('/:admissionId/complete', ...canManage, controller.completeAdmission);

  // Journey reads
  router.get('/:admissionId/timeline', ...canManage, controller.getTimeline);
  router.get('/:admissionId/status', ...canManage, controller.getStatus);

  return router;
}

module.exports = { createAdmissionRouter };
