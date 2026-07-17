'use strict';

// Optional .env loading — never fatal if dotenv is absent (mock-first has defaults).
try {
  require('dotenv').config();
} catch {
  /* dotenv not installed / no .env — fine, all values have safe defaults */
}

/**
 * Environment/configuration loader for the platform.
 *
 * Centralizes all environment reads so the rest of the codebase never touches
 * process.env directly. Values are safe defaults for the mock-first platform
 * (no database, no external providers required to boot).
 */
const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 5000,
  logLevel: process.env.LOG_LEVEL || 'info',

  // Persistence mode. The platform runs entirely on mock repositories today.
  // `DATABASE_URL` is intentionally unused until the Prisma phase.
  persistence: process.env.PERSISTENCE_MODE || 'mock',

  // Auth skeleton settings (mock-first; not production crypto).
  auth: {
    tokenPrefix: 'vh_',
    // The single mock password accepted by the auth skeleton in demo mode.
    demoPassword: process.env.DEMO_PASSWORD || 'password',
    sessionTtlMinutes: parseInt(process.env.SESSION_TTL_MINUTES, 10) || 720,
  },
});

module.exports = { env };
