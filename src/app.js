'use strict';

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');

const { tenantContext } = require('./shared/middleware/tenantContext');
const { notFoundHandler, errorHandler } = require('./shared/middleware/errorHandler');
const { ok } = require('./shared/http/ApiResponse');
const { buildContainer } = require('./container');

/**
 * Builds the mock-first Express app (NO database required).
 *
 * This is the new clean-architecture entrypoint. It boots with an in-memory
 * store, mounts module routers from the DI container, and enforces the tenant
 * context + standard response envelope globally. The legacy Mongoose server
 * (see ../legacy) is untouched and still runnable in parallel.
 */
function createApp() {
  const app = express();
  const container = buildContainer();

  app.use(helmet());
  app.use(compression());
  app.use(express.json({ limit: '10mb' }));
  app.use(cors());

  // Every request gets a tenant/identity context (schoolId/campusId/academicYearId).
  app.use(tenantContext);

  app.get('/health', (_req, res) => {
    res.json(
      ok(
        { status: 'OK', mode: 'mock-first', database: 'none (in-memory)' },
        { message: 'Vidya Hive backend (mock-first) is running' },
      ),
    );
  });

  // Module routers (composition root wires controller→service→repository).
  app.use('/api/admission', container.routers.admission);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return { app, container };
}

module.exports = { createApp };
