'use strict';

const { newBaseEntity } = require('../domain/entities/BaseEntity');
const { systemContext } = require('../shared/context/RequestContext');
const { UserRole, GuardianRelationship } = require('../domain/enums');
const { PERMISSIONS, ROLE_PERMISSIONS, ROLE_LABELS } = require('./permissions.catalogue');
const { DEMO_SCHOOL_ID, DEMO_CAMPUS_ID, DEMO_ACADEMIC_YEAR_ID } = require('../shared/constants');

/**
 * Seed the identity foundation so the mock-first platform resolves a real
 * School Context with NO database. Deterministic (fixed ids + timestamp) for
 * stable demos. Mirrors the seven canonical roles and the demo users the
 * frontend already knows (admin@school.com … password: "password").
 *
 * @param {import('../database/InMemoryStore').InMemoryStore} store
 */
function seedIdentity(store) {
  const NOW = '2026-01-01T00:00:00.000Z';
  const base = (ctx, id, over) => ({ ...newBaseEntity(ctx, { id, now: NOW }), ...over });

  const schoolCtx = systemContext(DEMO_SCHOOL_ID);
  const campusCtx = systemContext(DEMO_SCHOOL_ID, { campusId: DEMO_CAMPUS_ID });

  // School (tenant root: its own id is its schoolId)
  store.seed('schools', [
    base(schoolCtx, DEMO_SCHOOL_ID, { name: 'Vidya Hive Demo School', code: 'VHDS', settings: {} }),
  ]);

  // Campus
  store.seed('campuses', [
    base(schoolCtx, DEMO_CAMPUS_ID, { name: 'Main Campus', code: 'MAIN' }),
  ]);

  // Academic Year (current)
  store.seed('academic_years', [
    base(schoolCtx, DEMO_ACADEMIC_YEAR_ID, { label: '2026-27', startsOn: '2026-04-01', endsOn: '2027-03-31', isCurrent: true }),
  ]);

  // Permission catalogue
  store.seed('permissions', PERMISSIONS.map((p) => base(schoolCtx, `perm-${p.key}`, { key: p.key, label: p.label, group: p.group })));

  // Roles (seven canonical, with default grants)
  store.seed('roles', Object.values(UserRole).map((key) =>
    base(schoolCtx, `role-${key}`, { key, label: ROLE_LABELS[key], permissions: ROLE_PERMISSIONS[key] || [] }),
  ));

  // One demo user per role (emails match the frontend's known accounts)
  const people = {
    [UserRole.ADMIN]: ['John', 'Admin', 'admin@school.com'],
    [UserRole.PRINCIPAL]: ['Patricia', 'Principal', 'principal@school.com'],
    [UserRole.TEACHER]: ['Sarah', 'Teacher', 'teacher@school.com'],
    [UserRole.ACCOUNTANT]: ['Alan', 'Accountant', 'accountant@school.com'],
    [UserRole.LIBRARIAN]: ['Linda', 'Librarian', 'librarian@school.com'],
    [UserRole.GUARDIAN]: ['Mike', 'Guardian', 'guardian@school.com'],
    [UserRole.STUDENT]: ['Emma', 'Student', 'student@school.com'],
  };
  store.seed('users', Object.entries(people).map(([role, [firstName, lastName, email]]) =>
    base(campusCtx, `user-${role}`, { email, firstName, lastName, role, isActive: true }),
  ));

  // One Guardian Profile (FD-001), linked to the guardian User account
  store.seed('guardians', [
    base(campusCtx, 'guardian-0001', {
      userId: `user-${UserRole.GUARDIAN}`,
      firstName: 'Mike',
      lastName: 'Guardian',
      relationship: GuardianRelationship.FATHER,
      email: 'guardian@school.com',
      phone: '9000000001',
      isPrimary: true,
    }),
  ]);
}

module.exports = { seedIdentity };
