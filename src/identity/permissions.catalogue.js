'use strict';

const { UserRole } = require('../domain/enums');

/**
 * Permission catalogue + default role grants (identity foundation).
 *
 * This is the authorisation vocabulary of the platform. It mirrors the business
 * role model (docs/domain/role.md, docs/domain/permission.md) and the seven
 * canonical roles (DECISIONS.md D-003). Per-School overrides are possible later
 * (D-010); these are the platform defaults used to seed the Role entities.
 *
 * NOTE: this defines the *foundation* only. The permissions themselves gate
 * future business features; none of those features are implemented in this phase.
 */

/** @type {Array<{ key: string, label: string, group: string }>} */
const PERMISSIONS = [
  { key: 'manage_users', label: 'Manage Users', group: 'Administration' },
  { key: 'manage_school', label: 'Manage School', group: 'Administration' },
  { key: 'manage_settings', label: 'Manage Settings', group: 'Administration' },
  { key: 'manage_roles', label: 'Manage Roles & Permissions', group: 'Administration' },
  { key: 'view_students', label: 'View Students', group: 'Academic' },
  { key: 'view_staff', label: 'View Staff', group: 'Academic' },
  { key: 'view_analytics', label: 'View Analytics', group: 'Academic' },
  { key: 'view_notifications', label: 'View Notifications', group: 'General' },
  // Admission workflow (Workflow 1)
  { key: 'manage_admissions', label: 'Manage Admissions', group: 'Admission' },
  { key: 'decide_admission', label: 'Decide Admission Outcome', group: 'Admission' },
  { key: 'record_admission_payment', label: 'Record Admission Payment', group: 'Admission' },
  // Daily Attendance workflow (Workflow 2)
  { key: 'mark_attendance', label: 'Mark Attendance', group: 'Attendance' },
  { key: 'view_attendance', label: 'View Attendance', group: 'Attendance' },
  // Fee Relationship workflow (Workflow 3)
  { key: 'manage_fees', label: 'Manage Fee Relationships', group: 'Fees' },
  { key: 'approve_concession', label: 'Approve Fee Concessions', group: 'Fees' },
  { key: 'view_fees', label: 'View Fee Relationships', group: 'Fees' },
  // Student Development workflow (Workflow 4)
  { key: 'manage_development', label: 'Manage Student Development', group: 'Development' },
  { key: 'approve_intervention', label: 'Approve Interventions', group: 'Development' },
  { key: 'view_development', label: 'View Student Development', group: 'Development' },
];

/** `['all']` is a wildcard granting every permission. */
const ROLE_PERMISSIONS = {
  [UserRole.ADMIN]: ['all'],
  [UserRole.PRINCIPAL]: ['view_analytics', 'view_students', 'view_staff', 'view_notifications', 'manage_admissions', 'decide_admission', 'record_admission_payment', 'view_attendance', 'view_fees', 'approve_concession', 'view_development', 'approve_intervention'],
  [UserRole.TEACHER]: ['view_students', 'view_notifications', 'mark_attendance', 'view_attendance', 'manage_development', 'view_development'],
  [UserRole.ACCOUNTANT]: ['view_students', 'view_notifications', 'record_admission_payment', 'manage_fees', 'view_fees'],
  [UserRole.LIBRARIAN]: ['view_students', 'view_notifications'],
  [UserRole.GUARDIAN]: ['view_notifications'],
  [UserRole.STUDENT]: ['view_notifications'],
};

const ROLE_LABELS = {
  [UserRole.ADMIN]: 'Admin',
  [UserRole.PRINCIPAL]: 'Principal',
  [UserRole.TEACHER]: 'Teacher',
  [UserRole.ACCOUNTANT]: 'Accountant',
  [UserRole.LIBRARIAN]: 'Librarian',
  [UserRole.GUARDIAN]: 'Guardian',
  [UserRole.STUDENT]: 'Student',
};

module.exports = { PERMISSIONS, ROLE_PERMISSIONS, ROLE_LABELS };
