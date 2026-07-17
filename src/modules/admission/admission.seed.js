'use strict';

const { newBaseEntity } = require('../../domain/entities/BaseEntity');
const { systemContext } = require('../../shared/context/RequestContext');

/**
 * Seed a couple of demo students so the mock-first backend returns data
 * immediately (no DB). Tenant = DEMO_SCHOOL_ID. Ids are fixed for stable demos.
 *
 * @param {import('../../database/InMemoryStore').InMemoryStore} store
 * @param {string} schoolId
 */
function seedAdmission(store, schoolId) {
  const ctx = systemContext(schoolId);
  const mk = (id, over) => ({
    ...newBaseEntity(ctx, { id, now: '2026-01-01T00:00:00.000Z' }),
    role: 'student',
    isActive: true,
    ...over,
  });

  store.seed('students', [
    mk('stu-0001', { firstName: 'Emma', lastName: 'Student', email: 'emma@demo.school', studentId: 'S-0001', grade: '5', section: 'A' }),
    mk('stu-0002', { firstName: 'Liam', lastName: 'Kumar', email: 'liam@demo.school', studentId: 'S-0002', grade: '5', section: 'B' }),
  ]);
}

module.exports = { seedAdmission };
