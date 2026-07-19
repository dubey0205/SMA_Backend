'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');

/** Offer mock repository — data access only. Implements IOfferRepository. */
class OfferMockRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'offers');
  }

  async findByAdmission(ctx, admissionId) {
    return this._scoped(ctx).find((o) => o.admissionId === admissionId) || null;
  }
}

module.exports = OfferMockRepository;
