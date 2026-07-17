'use strict';

/**
 * Platform server entrypoint (mock-first).
 *
 * Seeds the identity foundation into the in-memory store, builds the app with NO
 * database, and listens. Run with `npm run dev` (nodemon) or `node src/server.js`.
 */
const { createApp } = require('./app');
const { seedAll } = require('./container');
const { logger } = require('./shared/logging/logger');
const { env } = require('./config/env');

seedAll();
const { app } = createApp();

if (require.main === module) {
  app.listen(env.port, () => {
    logger.info('platform.listening', {
      port: env.port,
      env: env.nodeEnv,
      health: `http://localhost:${env.port}/health`,
    });
  });
}

module.exports = app;
