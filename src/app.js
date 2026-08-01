'use strict';

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');

const { API_PREFIX, API_VERSION } = require('./config/apiVersion');
const { requestLogger } = require('./shared/middleware/requestLogger');
const { notFoundHandler, errorHandler } = require('./shared/middleware/errorHandler');
const { ok } = require('./shared/http/ApiResponse');
const { buildContainer } = require('./container');

/**
 * Builds the Vidya Hive platform app (mock-first, NO database).
 *
 * Global pipeline for every request:
 *   requestLogger → authenticate (optional) → School Context resolver → routes
 *
 * After the resolver, `req.context` carries schoolId, campusId, academicYearId,
 * authenticatedUser, role, and permissions — available everywhere. Routers are
 * mounted under a version prefix (/api/v1).
 */
function createApp() {
  const app = express();
  const container = buildContainer();
  const { identity } = container;

  // Security + parsing
  app.use(helmet());
  app.use(compression());
  app.use(express.json({ limit: '10mb' }));
  app.use(cors());

  // Correlation + identity pipeline
  app.use(requestLogger);
  app.use(identity.middleware.authenticate);   // resolves req.authSession if a token is present
  app.use(identity.middleware.schoolContext);  // resolves req.context (tenant + identity)

  // Health check (public)
  app.get('/health', (_req, res) => {
    res.json(
      ok(
        {
          status: 'OK',
          mode: 'mock-first',
          apiVersion: API_VERSION,
          database: 'none (in-memory mock repositories)',
          workflowEngine: 'active',
          workflows: container.workflowEngine.available(),
          decisionEngine: 'skeleton',
        },
        { message: 'Vidya Hive platform is running' },
      ),
    );
  });

  // Versioned routers: identity foundation + Workflow 1 (Student Admission)
  app.use(`${API_PREFIX}/auth`, identity.routers.auth);
  app.use(`${API_PREFIX}/identity`, identity.routers.identity);
  app.use(`${API_PREFIX}/admission`, container.admission.router);
  app.use(`${API_PREFIX}/attendance`, container.attendance.router);
  app.use(`${API_PREFIX}/fees`, container.fees.router);
  app.use(`${API_PREFIX}/development`, container.development.router);
  app.use(`${API_PREFIX}/attention`, container.attention.router);

  // 404 + global error envelope
  app.use(notFoundHandler);
  app.use(errorHandler);

  return { app, container };
}

module.exports = { createApp };
