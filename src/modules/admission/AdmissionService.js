'use strict';

const AppError = require('../../shared/http/AppError');
const { createEvent } = require('../../events/DomainEvent');
const { EVENTS } = require('../../events/definitions');

/**
 * AdmissionService — business logic for admitting and listing students.
 *
 * Depends ONLY on injected collaborators (repository interface, event bus,
 * notification service) — never on Express, never on a concrete DB. This is the
 * Dependency-Inversion boundary that makes the module testable and storage-
 * agnostic.
 *
 * Note how a side effect (guardian welcome) is expressed as an event +
 * NotificationService call, not a direct email send.
 */
class AdmissionService {
  /**
   * @param {object} deps
   * @param {import('../../repositories/interfaces/IRepository')} deps.repository
   * @param {import('../../events/EventBus').EventBus} deps.eventBus
   * @param {import('../../notifications/NotificationService')} deps.notifications
   */
  constructor({ repository, eventBus, notifications }) {
    this.repository = repository;
    this.eventBus = eventBus;
    this.notifications = notifications;
  }

  /**
   * @param {import('../../shared/context/RequestContext').RequestContext} ctx
   * @param {object} query
   */
  async listStudents(ctx, query) {
    const { items, total, page, limit } = await this.repository.list(ctx, {
      ...query,
      searchFields: ['firstName', 'lastName', 'email', 'studentId'],
    });
    return { items, total, page, limit };
  }

  /**
   * @param {import('../../shared/context/RequestContext').RequestContext} ctx
   * @param {string} id
   */
  async getStudent(ctx, id) {
    const student = await this.repository.findById(ctx, id);
    if (!student) throw AppError.notFound('Student');
    return student;
  }

  /**
   * Admit a new student. Emits StudentAdmitted and requests a guardian
   * notification (via events — never a direct send).
   *
   * @param {import('../../shared/context/RequestContext').RequestContext} ctx
   * @param {import('./dto/AdmitStudentDto').AdmitStudentDto} dto
   */
  async admitStudent(ctx, dto) {
    const student = await this.repository.create(ctx, {
      firstName: dto.firstName,
      lastName: dto.lastName,
      email: dto.email,
      role: 'student',
      isActive: true,
      studentId: dto.studentId,
      grade: dto.grade,
      section: dto.section,
      parentId: dto.parentId ?? null,
      dateOfBirth: dto.dateOfBirth ?? null,
    });

    await this.eventBus.publish(
      createEvent(EVENTS.STUDENT_ADMITTED, ctx, {
        studentId: student.id,
        grade: student.grade,
      }),
    );

    if (dto.parentId) {
      await this.notifications.notify(ctx, {
        recipientId: dto.parentId,
        templateKey: 'student.admitted',
        data: { studentName: `${student.firstName} ${student.lastName}` },
      });
    }

    return student;
  }
}

module.exports = AdmissionService;
