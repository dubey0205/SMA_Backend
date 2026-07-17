'use strict';

const express = require('express');
const { requireTenant } = require('../../shared/middleware/tenantContext');
const { createAdmissionController } = require('./AdmissionController');

/**
 * Admission routes. Built as a factory that receives the wired controller from
 * the composition root, so the module has no hidden global state.
 *
 * `requireTenant` guarantees every request here is tenant-scoped (schoolId).
 *
 * @param {{ controller: ReturnType<typeof createAdmissionController> }} deps
 */
function createAdmissionRouter({ controller }) {
  const router = express.Router();
  router.use(requireTenant);

  router.get('/students', controller.list);
  router.get('/students/:id', controller.getOne);
  router.post('/students', controller.admit);

  return router;
}

module.exports = { createAdmissionRouter, createAdmissionController };
