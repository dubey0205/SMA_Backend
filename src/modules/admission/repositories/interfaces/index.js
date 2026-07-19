'use strict';

/* eslint-disable no-unused-vars */

const IRepository = require('../../../../repositories/interfaces/IRepository');

/**
 * Admission repository CONTRACTS.
 *
 * Services depend on these interfaces only — never on a concrete implementation.
 * Each extends the platform `IRepository` (tenant-scoped list/findById/create/
 * update/archive) and adds the few lookups the admission domain needs.
 *
 * Repositories are **data access only**: no business rules, no events, no audit.
 * Mock implementations live in `../mock`; Prisma implementations will slot in
 * behind the same contracts with no service change.
 */

/** @extends {IRepository<import('../../entities').Applicant>} */
class IApplicantRepository extends IRepository {
  /** Find a potential duplicate applicant within the tenant + academic year. */
  async findDuplicate(ctx, { firstName, lastName, dateOfBirth }) {
    throw new Error('IApplicantRepository.findDuplicate not implemented');
  }
}

/** @extends {IRepository<import('../../entities').Admission>} */
class IAdmissionRepository extends IRepository {
  /** All admissions belonging to one applicant. */
  async findByApplicant(ctx, applicantId) {
    throw new Error('IAdmissionRepository.findByApplicant not implemented');
  }
}

/** @extends {IRepository<import('../../entities').Offer>} */
class IOfferRepository extends IRepository {
  /** The current offer for an admission, if any. */
  async findByAdmission(ctx, admissionId) {
    throw new Error('IOfferRepository.findByAdmission not implemented');
  }
}

/** @extends {IRepository<import('../../entities').SeatReservation>} */
class ISeatReservationRepository extends IRepository {
  /** Count seats currently reserved for a grade in the context's academic year. */
  async countReserved(ctx, grade) {
    throw new Error('ISeatReservationRepository.countReserved not implemented');
  }
}

/** @extends {IRepository<import('../../entities').AdmissionTimeline>} */
class IAdmissionTimelineRepository extends IRepository {
  /** The timeline belonging to an admission. */
  async findByAdmission(ctx, admissionId) {
    throw new Error('IAdmissionTimelineRepository.findByAdmission not implemented');
  }
}

/** @extends {IRepository<import('../../entities').Student>} */
class IStudentRepository extends IRepository {
  /** Ensure the Admission Number is unique within the School. */
  async existsByAdmissionNumber(ctx, admissionNumber) {
    throw new Error('IStudentRepository.existsByAdmissionNumber not implemented');
  }
  /** Count students in a grade (used for section allocation). */
  async countByGrade(ctx, grade) {
    throw new Error('IStudentRepository.countByGrade not implemented');
  }
}

module.exports = {
  IApplicantRepository,
  IAdmissionRepository,
  IOfferRepository,
  ISeatReservationRepository,
  IAdmissionTimelineRepository,
  IStudentRepository,
};
