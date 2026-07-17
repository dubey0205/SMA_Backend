'use strict';

/**
 * Identity domain entity shapes.
 *
 * These describe the foundational identity entities the whole platform resolves
 * a request against. They follow the business documentation under
 * docs/domain/ (school, campus, academic-year, role, permission, user/guardian)
 * and every one extends the platform BaseEntity contract (tenant + audit +
 * workflow provenance). Storage-agnostic: mock repositories and the future
 * Prisma models both conform.
 *
 * @typedef {import('../domain/entities/BaseEntity').BaseEntity} BaseEntity
 *
 * @typedef {BaseEntity & {
 *   name: string,
 *   code: string,
 *   settings?: object          // per-School configuration (JSONB later)
 * }} SchoolEntity
 *
 * @typedef {BaseEntity & {
 *   name: string,
 *   code: string
 * }} CampusEntity
 *
 * @typedef {BaseEntity & {
 *   label: string,             // e.g. "2026-27"
 *   startsOn?: string,
 *   endsOn?: string,
 *   isCurrent: boolean
 * }} AcademicYearEntity
 *
 * @typedef {BaseEntity & {
 *   key: string,               // domain/enums UserRole value
 *   label: string,
 *   permissions: string[]      // permission keys, or ['all']
 * }} RoleEntity
 *
 * @typedef {BaseEntity & {
 *   key: string,               // e.g. "manage_users"
 *   label: string,
 *   group: string
 * }} PermissionEntity
 *
 * @typedef {BaseEntity & {
 *   email: string,
 *   firstName: string,
 *   lastName: string,
 *   role: string,              // domain/enums UserRole
 *   phone?: string,
 *   isActive: boolean,
 *   lastLogin?: string
 * }} UserEntity
 *
 * @typedef {BaseEntity & {
 *   userId?: string,           // link to a User account, if the guardian signs in
 *   firstName: string,
 *   lastName: string,
 *   relationship: string,      // e.g. "mother", "legal-guardian"
 *   phone?: string,
 *   email?: string,
 *   isPrimary: boolean
 * }} GuardianEntity
 */

module.exports = {};
