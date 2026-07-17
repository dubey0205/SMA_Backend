'use strict';

/**
 * Canonical domain enums for Vidya Hive.
 *
 * The 7-role model is the single source of truth (see DECISIONS.md, D-003).
 * The frontend `UserRole` and the future Prisma schema both mirror these values.
 */

/** @readonly @enum {string} */
const UserRole = Object.freeze({
  ADMIN: 'admin',
  PRINCIPAL: 'principal',
  TEACHER: 'teacher',
  ACCOUNTANT: 'accountant',
  LIBRARIAN: 'librarian',
  PARENT: 'parent',
  STUDENT: 'student',
});

/** Lifecycle status carried by every entity (soft-state, never hard-delete). */
/** @readonly @enum {string} */
const EntityStatus = Object.freeze({
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  PENDING: 'pending',
  ARCHIVED: 'archived',
  SUSPENDED: 'suspended',
});

/** Origin of a mutation — human action vs an automated workflow. */
/** @readonly @enum {string} */
const ActorType = Object.freeze({
  USER: 'user',
  WORKFLOW: 'workflow',
  SYSTEM: 'system',
});

const ROLE_VALUES = Object.freeze(Object.values(UserRole));

module.exports = { UserRole, EntityStatus, ActorType, ROLE_VALUES };
