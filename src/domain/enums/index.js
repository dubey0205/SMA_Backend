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
  // FD-001: Guardian is the primary identity. "Parent" is NOT a role — it
  // survives only as a Relationship value on the Guardian↔Student link.
  GUARDIAN: 'guardian',
  STUDENT: 'student',
});

/**
 * FD-001 — how a Guardian relates to a particular Student. A property of the
 * Guardian↔Student link, not of the person.
 * @readonly @enum {string}
 */
const GuardianRelationship = Object.freeze({
  MOTHER: 'mother',
  FATHER: 'father',
  GRANDPARENT: 'grandparent',
  LEGAL_GUARDIAN: 'legal_guardian',
  OTHER: 'other',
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

module.exports = { UserRole, GuardianRelationship, EntityStatus, ActorType, ROLE_VALUES };
