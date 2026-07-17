'use strict';

/**
 * Platform logger — a small, dependency-free structured logger.
 *
 * Reusable across the whole platform. Emits level-tagged JSON-ish lines and
 * supports child loggers that carry context (requestId, schoolId, userId), so
 * every log line from a request is correlated. This is the single logging seam;
 * nothing else should call console directly.
 *
 * A real transport (file/ship-to-collector) can replace the sink later without
 * touching call sites.
 */

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const activeLevel = LEVELS[process.env.LOG_LEVEL] || LEVELS.info;

function write(level, bindings, message, meta) {
  if (LEVELS[level] < activeLevel) return;
  const line = {
    level,
    time: new Date().toISOString(),
    msg: message,
    ...bindings,
    ...(meta && typeof meta === 'object' ? meta : meta !== undefined ? { detail: meta } : {}),
  };
  const sink = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
  sink(JSON.stringify(line));
}

class Logger {
  constructor(bindings = {}) {
    this.bindings = bindings;
  }

  /** Return a new logger that carries additional context on every line. */
  child(bindings = {}) {
    return new Logger({ ...this.bindings, ...bindings });
  }

  debug(message, meta) { write('debug', this.bindings, message, meta); }
  info(message, meta) { write('info', this.bindings, message, meta); }
  warn(message, meta) { write('warn', this.bindings, message, meta); }
  error(message, meta) { write('error', this.bindings, message, meta); }
}

/** Root logger. Modules typically use `logger.child({ module: 'identity' })`. */
const logger = new Logger({ app: 'vidyahive-platform' });

module.exports = { logger, Logger };
