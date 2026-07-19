'use strict';

const BaseService = require('../../../shared/service/BaseService');
const AppError = require('../../../shared/http/AppError');
const { nowIso } = require('../../../shared/utils/id');
const { SeatStatus } = require('../entities');

/**
 * SeatService — seat availability and reservation.
 *
 * FD-003: **an Offer reserves nothing.** A seat is created here only on Offer
 * Acceptance (plus the token payment where the School requires one), which is
 * why this service is called from the ACCEPT_OFFER transition and nowhere else.
 *
 * Capacity is School configuration, never code. If capacity is exhausted the
 * reservation **fails explicitly** — the platform deliberately does NOT invent a
 * remedy (auto-waitlist / auto-refund), because the over-acceptance policy is an
 * open founder decision (ratification report CR-2).
 */
class SeatService extends BaseService {
  constructor({ repository, logger }) {
    super({ logger });
    this.repository = repository;
  }

  /** Seats left for a grade in this tenant + academic year. */
  async availability(ctx, grade, config) {
    const capacity = (config.seatCapacity || {})[grade];
    this.ensure(capacity !== undefined, `No seat capacity configured for grade ${grade}`, 409, 'SEAT_CAPACITY_NOT_CONFIGURED');
    const reserved = await this.repository.countReserved(ctx, grade);
    return { capacity, reserved, available: Math.max(0, capacity - reserved) };
  }

  /**
   * Reserve one seat. Throws SEAT_UNAVAILABLE when the grade is full.
   * @returns {Promise<import('../entities').SeatReservation>}
   */
  async reserve(ctx, { admissionId, grade }, config) {
    const { capacity, reserved, available } = await this.availability(ctx, grade, config);
    if (available <= 0) {
      throw new AppError(
        `No seats available for grade ${grade}`,
        409,
        'SEAT_UNAVAILABLE',
        { grade, capacity, reserved },
      );
    }
    return this.repository.create(ctx, {
      admissionId,
      grade,
      reservedAt: nowIso(),
      seatStatus: SeatStatus.RESERVED,
    });
  }

  /** Release a held seat (e.g. withdrawal). Kept minimal — no policy implied. */
  async release(ctx, seatReservationId) {
    const seat = await this.repository.findById(ctx, seatReservationId);
    this.ensureFound(seat, 'Seat reservation');
    return this.repository.update(ctx, seatReservationId, { seatStatus: SeatStatus.RELEASED });
  }
}

module.exports = SeatService;
