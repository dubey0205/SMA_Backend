'use strict';

/**
 * Domain entity typedefs.
 *
 * These describe the *shape* of business entities independent of any storage
 * technology. Mock repositories and (future) Prisma models both conform to
 * them. Every entity extends {@link BaseEntity} and therefore carries the full
 * tenant + audit + workflow contract.
 *
 * @typedef {import('./BaseEntity').BaseEntity} BaseEntity
 *
 * @typedef {BaseEntity & {
 *   email: string,
 *   firstName: string,
 *   lastName: string,
 *   role: string,          // domain/enums UserRole
 *   phone?: string,
 *   isActive: boolean,
 *   lastLogin?: string
 * }} UserEntity
 *
 * @typedef {UserEntity & {
 *   studentId: string,
 *   grade: string,
 *   section: string,
 *   parentId?: string,
 *   dateOfBirth?: string,
 *   admissionId?: string
 * }} StudentEntity
 *
 * @typedef {UserEntity & {
 *   teacherId: string,
 *   subjects: string[],
 *   classes: string[]
 * }} TeacherEntity
 *
 * @typedef {BaseEntity & {
 *   studentId: string,
 *   classId: string,
 *   date: string,
 *   attendanceStatus: string
 * }} AttendanceEntity
 *
 * @typedef {BaseEntity & {
 *   studentId: string,
 *   type: string,
 *   amount: number,
 *   dueDate: string,
 *   feeStatus: string
 * }} FeeEntity
 */

const { newBaseEntity, touch } = require('./BaseEntity');

module.exports = { newBaseEntity, touch };
