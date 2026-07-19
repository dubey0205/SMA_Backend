'use strict';

const BaseService = require('../../../shared/service/BaseService');
const AppError = require('../../../shared/http/AppError');
const { nowIso } = require('../../../shared/utils/id');
const { AdmissionState } = require('../entities');

/**
 * AdmissionService — the admission journey record and the applicant→Student
 * conversion.
 *
 * Key invariant enforced here: **a Student does not exist before a successful
 * admission.** `completeAdmission` is the only place a Student is created, and
 * it refuses to run twice for the same admission.
 */
class AdmissionService extends BaseService {
  /**
   * @param {object} deps
   * @param {import('../repositories/interfaces').IAdmissionRepository} deps.repository
   * @param {import('../repositories/interfaces').IStudentRepository} deps.studentRepository
   * @param {import('./ApplicantService')} deps.applicantService
   */
  constructor({ repository, studentRepository, applicantService, logger }) {
    super({ logger });
    this.repository = repository;
    this.studentRepository = studentRepository;
    this.applicantService = applicantService;
  }

  async getById(ctx, id) {
    return this.ensureFound(await this.repository.findById(ctx, id), 'Admission');
  }

  /**
   * Open the admission journey for an applicant.
   * FD-004: whether an assessment is required comes from School configuration —
   * it is never derived in code from the grade itself.
   */
  async open(ctx, { applicantId, gradeApplyingFor }, config) {
    const assessmentRequired = (config.assessmentRequiredForGrades || []).includes(gradeApplyingFor);
    return this.repository.create(ctx, {
      applicantId,
      gradeApplyingFor,
      admissionState: AdmissionState.ENQUIRY,
      assessmentRequired,
      assessment: null,
    });
  }

  async setState(ctx, admissionId, admissionState, patch = {}) {
    return this.repository.update(ctx, admissionId, { admissionState, ...patch });
  }

  async scheduleAssessment(ctx, admissionId, { scheduledAt }) {
    const admission = await this.getById(ctx, admissionId);
    this.ensure(admission.assessmentRequired, 'This admission does not require an assessment', 409, 'ASSESSMENT_NOT_REQUIRED');
    return this.repository.update(ctx, admissionId, {
      assessment: { ...(admission.assessment || {}), scheduledAt },
    });
  }

  async recordAssessment(ctx, admissionId, { outcome, score }) {
    const admission = await this.getById(ctx, admissionId);
    return this.repository.update(ctx, admissionId, {
      assessment: {
        ...(admission.assessment || {}),
        completedAt: nowIso(),
        outcome,
        score: score ?? null,
        evaluatedBy: ctx.userId || null,
      },
    });
  }

  /**
   * Record the admission-fee payment. The amount must match what the offer
   * stated; a mismatch is rejected rather than partially accepted (concessions
   * and instalments are a future finance capability, not assumed here).
   */
  async recordPayment(ctx, admissionId, { amount, reference }, offer) {
    const expected = offer.admissionFeeAmount;
    if (Number(amount) !== Number(expected)) {
      throw new AppError('Payment amount does not match the admission fee', 422, 'PAYMENT_AMOUNT_MISMATCH', {
        expected,
        received: amount,
      });
    }
    return this.repository.update(ctx, admissionId, {
      admissionFeePayment: { amount: Number(amount), reference, receivedAt: nowIso() },
    });
  }

  /**
   * Convert the Applicant into a Student — the only place this happens.
   * Allocates a class/section from configuration and assigns a School-unique
   * Admission Number.
   */
  async completeAdmission(ctx, admissionId, config) {
    const admission = await this.getById(ctx, admissionId);
    if (admission.studentId) {
      throw new AppError('This admission has already been completed', 409, 'DUPLICATE_ADMISSION', {
        studentId: admission.studentId,
      });
    }

    const applicant = await this.applicantService.getById(ctx, admission.applicantId);
    const grade = admission.gradeApplyingFor;

    const section = await this._allocateSection(ctx, grade, config);
    const admissionNumber = await this._nextAdmissionNumber(ctx);

    const student = await this.studentRepository.create(ctx, {
      admissionNumber,
      applicantId: applicant.id,
      admissionId,
      firstName: applicant.firstName,
      lastName: applicant.lastName,
      dateOfBirth: applicant.dateOfBirth,
      grade,
      section,
      enrollmentStatus: 'active',
    });

    await this.applicantService.markAdmitted(ctx, applicant.id);

    const updated = await this.repository.update(ctx, admissionId, {
      // The admission record must reach COMPLETED with the workflow run, or a
      // finished admission still looks like it is holding a seat.
      admissionState: AdmissionState.COMPLETED,
      studentId: student.id,
      admissionNumber,
      classAllocation: { grade, section },
    });

    return { student, admission: updated, applicant };
  }

  /** Link the provisioned guardian account to the admission. */
  async attachGuardianAccount(ctx, admissionId, { userId, guardianProfileId }) {
    return this.repository.update(ctx, admissionId, { guardianUserId: userId, guardianProfileId });
  }

  /**
   * Class allocation is configuration-driven (sections per grade), filling the
   * least-populated section. No section layout is assumed in code.
   * @private
   */
  async _allocateSection(ctx, grade, config) {
    const sections = (config.sections || {})[grade];
    this.ensure(
      Array.isArray(sections) && sections.length > 0,
      `No sections configured for grade ${grade}`,
      409,
      'SECTIONS_NOT_CONFIGURED',
    );
    const counts = await Promise.all(
      sections.map(async (s) => ({
        section: s,
        count: (await this.studentRepository.list(ctx, { limit: 10000 })).items.filter(
          (st) => st.grade === grade && st.section === s,
        ).length,
      })),
    );
    counts.sort((a, b) => a.count - b.count || a.section.localeCompare(b.section));
    return counts[0].section;
  }

  /**
   * Admission Numbers are unique within a School and never reused.
   * @private
   */
  async _nextAdmissionNumber(ctx) {
    const { total } = await this.studentRepository.list(ctx, { limit: 1 });
    let seq = total + 1;
    // Defensive: skip any number already taken.
    // eslint-disable-next-line no-await-in-loop
    while (await this.studentRepository.existsByAdmissionNumber(ctx, this._formatAdmissionNumber(ctx, seq))) {
      seq += 1;
    }
    return this._formatAdmissionNumber(ctx, seq);
  }

  /** @private */
  _formatAdmissionNumber(ctx, seq) {
    const year = (ctx.academicYearId || 'ay').toString().replace(/[^0-9a-z]/gi, '').toUpperCase();
    return `ADM-${year}-${String(seq).padStart(4, '0')}`;
  }
}

module.exports = AdmissionService;
