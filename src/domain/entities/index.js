'use strict';

/**
 * Generic domain entity contract.
 *
 * This layer holds only the STORAGE-AGNOSTIC, reusable entity contract shared by
 * the whole platform — `BaseEntity` and its factories. Domain-specific entity
 * shapes live with their domain (e.g. identity entities in src/identity/
 * entities.js); business entities arrive with their future modules.
 *
 * @typedef {import('./BaseEntity').BaseEntity} BaseEntity
 */

const { newBaseEntity, touch } = require('./BaseEntity');

module.exports = { newBaseEntity, touch };
