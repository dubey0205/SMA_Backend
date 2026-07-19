'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');

/**
 * Applicant mock repository — data access only, tenant-scoped by the base class.
 * Implements the IApplicantRepository contract.
 */
class ApplicantMockRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'applicants');
  }

  /**
   * A duplicate is the same child (name + date of birth) already applying within
   * the same tenant and academic year. Matching is a data lookup; the *decision*
   * that this is a duplicate belongs to the service.
   */
  async findDuplicate(ctx, { firstName, lastName, dateOfBirth }) {
    const norm = (s) => String(s || '').trim().toLowerCase();
    return (
      this._scoped(ctx).find(
        (a) =>
          norm(a.firstName) === norm(firstName) &&
          norm(a.lastName) === norm(lastName) &&
          a.dateOfBirth === dateOfBirth,
      ) || null
    );
  }
}

module.exports = ApplicantMockRepository;
