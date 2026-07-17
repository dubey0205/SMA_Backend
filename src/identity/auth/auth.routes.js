'use strict';

const express = require('express');

/**
 * Authentication routes (skeleton). Built as a factory receiving the wired
 * controller + guards from the composition root.
 *
 * @param {object} deps
 * @param {import('./AuthController')} deps.controller
 * @param {Function} deps.requireAuth
 */
function createAuthRouter({ controller, requireAuth }) {
  const router = express.Router();
  router.post('/login', controller.login);      // public (tenant baseline required)
  router.get('/me', requireAuth, controller.me);
  router.post('/logout', requireAuth, controller.logout);
  return router;
}

module.exports = { createAuthRouter };
