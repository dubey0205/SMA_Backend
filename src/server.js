'use strict';

/**
 * Mock-first server entrypoint (Phase 0).
 *
 * Boots the clean-architecture app with NO database, seeds the in-memory store
 * with demo data, and listens. Run with `npm run dev` (nodemon) or
 * `node src/server.js`. The legacy Mongoose server lives at ../legacy/server.js
 * and is started with `npm run start:legacy`.
 */
const { createApp } = require('./app');
const { seedAll } = require('./container');

const PORT = process.env.PORT || 5000;

seedAll();
const { app } = createApp();

if (require.main === module) {
  app.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`Vidya Hive (mock-first) listening on :${PORT}  —  http://localhost:${PORT}/health`);
  });
}

module.exports = app;
