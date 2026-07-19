'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');
const { SeatStatus } = require('../../entities');

/**
 * SeatReservation mock repository — data access only.
 * Implements ISeatReservationRepository.
 */
class SeatReservationMockRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'seat_reservations');
  }

  /**
   * How many seats are currently held for a grade in this tenant + academic year.
   * The base class already scopes by schoolId/campusId/academicYearId.
   */
  async countReserved(ctx, grade) {
    return this._scoped(ctx).filter((s) => s.grade === grade && s.seatStatus === SeatStatus.RESERVED).length;
  }
}

module.exports = SeatReservationMockRepository;
