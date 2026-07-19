'use strict';

const BaseService = require('../../../shared/service/BaseService');
const AppError = require('../../../shared/http/AppError');
const { nowIso } = require('../../../shared/utils/id');
const { DocumentState, ApplicantStatus } = require('../entities');

/**
 * ApplicantService — the applicant side of the journey.
 *
 * An **Applicant is not a Student**. The applicant record exists from the
 * enquiry onward and only ever converts into a Student on successful admission
 * (that conversion is performed by AdmissionService, never here).
 */
class ApplicantService extends BaseService {
  constructor({ repository, logger }) {
    super({ logger });
    this.repository = repository;
  }

  async getById(ctx, id) {
    return this.ensureFound(await this.repository.findById(ctx, id), 'Applicant');
  }

  /**
   * Create the applicant from an enquiry.
   *
   * Duplicate rule: the same child (name + date of birth) may not be applying
   * twice within one School and Academic Year.
   * Documents start at `Pending`, each with its own lifecycle (FD-007).
   */
  async createFromEnquiry(ctx, dto, config) {
    const duplicate = await this.repository.findDuplicate(ctx, dto);
    if (duplicate) {
      throw new AppError(
        'An applicant with the same name and date of birth already exists for this academic year',
        409,
        'DUPLICATE_APPLICANT',
        { applicantId: duplicate.id },
      );
    }

    return this.repository.create(ctx, {
      firstName: dto.firstName,
      lastName: dto.lastName,
      dateOfBirth: dto.dateOfBirth,
      gradeApplyingFor: dto.gradeApplyingFor,
      guardian: {
        firstName: dto.guardianFirstName,
        lastName: dto.guardianLastName,
        email: dto.guardianEmail,
        phone: dto.guardianPhone || null,
        relationship: dto.guardianRelationship,
      },
      documents: (config.requiredDocuments || []).map((key) => ({
        key,
        state: DocumentState.PENDING,
        updatedAt: nowIso(),
      })),
      applicantStatus: ApplicantStatus.ENQUIRY,
      source: dto.source || 'web',
    });
  }

  /**
   * Record the submitted application. Each supplied document moves Pending →
   * Submitted; documents not supplied stay Pending (FD-007 — never a boolean).
   */
  async submitApplication(ctx, applicantId, dto) {
    const applicant = await this.getById(ctx, applicantId);
    const supplied = new Set(dto.documents || []);
    const documents = (applicant.documents || []).map((d) =>
      supplied.has(d.key) ? { ...d, state: DocumentState.SUBMITTED, updatedAt: nowIso() } : d,
    );
    return this.repository.update(ctx, applicantId, {
      documents,
      applicantStatus: ApplicantStatus.APPLIED,
    });
  }

  /** Move a single document through its own lifecycle (FD-007). */
  async setDocumentState(ctx, applicantId, documentKey, state, note) {
    const applicant = await this.getById(ctx, applicantId);
    const documents = (applicant.documents || []).map((d) =>
      d.key === documentKey ? { ...d, state, note: note || null, updatedAt: nowIso() } : d,
    );
    return this.repository.update(ctx, applicantId, { documents });
  }

  async markAdmitted(ctx, applicantId) {
    return this.repository.update(ctx, applicantId, { applicantStatus: ApplicantStatus.ADMITTED });
  }
}

module.exports = ApplicantService;
