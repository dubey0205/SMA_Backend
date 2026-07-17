'use strict';

const crypto = require('crypto');

/**
 * ID + timestamp helpers.
 *
 * Isolated here so the domain/service layers stay pure: they never call
 * Date.now()/random directly — they receive `id` and `now` from this seam.
 * Makes the whole stack deterministically testable and swap-friendly (a real
 * DB may generate ids server-side later).
 */

/** @returns {string} a sortable-ish unique id (uuid v4). */
function newId() {
  return crypto.randomUUID();
}

/** @returns {string} current time as an ISO string. */
function nowIso() {
  return new Date().toISOString();
}

module.exports = { newId, nowIso };
