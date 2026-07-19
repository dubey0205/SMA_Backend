'use strict';

const BaseService = require('../../../shared/service/BaseService');
const AppError = require('../../../shared/http/AppError');
const { nowIso } = require('../../../shared/utils/id');
const { OfferStatus } = require('../entities');

/**
 * OfferService — issuing, accepting and expiring Offers.
 *
 * FD-003: issuing an Offer does **not** reserve a seat and does not require one
 * to exist. Offer validity is School configuration.
 */
class OfferService extends BaseService {
  constructor({ repository, logger }) {
    super({ logger });
    this.repository = repository;
  }

  async getByAdmission(ctx, admissionId) {
    return this.repository.findByAdmission(ctx, admissionId);
  }

  /** Generate the offer, with its expiry and the amounts the family will owe. */
  async generate(ctx, { admissionId, applicantId }, config) {
    const existing = await this.repository.findByAdmission(ctx, admissionId);
    this.ensure(!existing, 'An offer already exists for this admission', 409, 'OFFER_ALREADY_EXISTS');

    const issuedAt = new Date();
    const expiresAt = new Date(issuedAt.getTime() + (config.offerValidityDays || 0) * 24 * 60 * 60 * 1000);

    return this.repository.create(ctx, {
      admissionId,
      applicantId,
      issuedAt: issuedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
      offerStatus: OfferStatus.ISSUED,
      tokenAmount: config.tokenAmount || 0,
      admissionFeeAmount: config.admissionFeeAmount || 0,
    });
  }

  /** True when the offer's validity window has passed. */
  isExpired(offer, at = new Date()) {
    return new Date(offer.expiresAt).getTime() < at.getTime();
  }

  /**
   * Accept an offer. Rejects an expired offer — the family must be re-offered,
   * which is a human decision, not something this service may assume.
   */
  async accept(ctx, offer) {
    if (offer.offerStatus !== OfferStatus.ISSUED) {
      throw new AppError(`Offer is ${offer.offerStatus}`, 409, 'OFFER_NOT_OPEN');
    }
    if (this.isExpired(offer)) {
      await this.repository.update(ctx, offer.id, { offerStatus: OfferStatus.EXPIRED });
      throw new AppError('Offer has expired', 409, 'OFFER_EXPIRED', { expiresAt: offer.expiresAt });
    }
    return this.repository.update(ctx, offer.id, { offerStatus: OfferStatus.ACCEPTED });
  }

  async expire(ctx, offer) {
    return this.repository.update(ctx, offer.id, { offerStatus: OfferStatus.EXPIRED });
  }
}

module.exports = OfferService;
