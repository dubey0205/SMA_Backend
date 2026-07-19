'use strict';

/**
 * Admission domain events and notification template keys.
 *
 * Rules (locked):
 *  - Code **emits events only**; nothing sends a notification directly.
 *  - A notification is requested by raising a `NotificationCreated` event through
 *    the platform NotificationService, using one of the template keys below.
 *  - Events are past-tense business facts and are tenant-stamped by the platform.
 */

/** The approved admission event catalogue. */
const ADMISSION_EVENTS = Object.freeze({
  APPLICANT_CREATED: 'ApplicantCreated',
  APPLICATION_SUBMITTED: 'ApplicationSubmitted',
  ASSESSMENT_SCHEDULED: 'AssessmentScheduled',
  ASSESSMENT_COMPLETED: 'AssessmentCompleted',
  OFFER_GENERATED: 'OfferGenerated',
  OFFER_ACCEPTED: 'OfferAccepted',
  OFFER_EXPIRED: 'OfferExpired',
  SEAT_RESERVED: 'SeatReserved',
  PAYMENT_RECEIVED: 'PaymentReceived',
  STUDENT_CREATED: 'StudentCreated',
  GUARDIAN_ACCOUNT_CREATED: 'GuardianAccountCreated',
  ADMISSION_COMPLETED: 'AdmissionCompleted',
});

/** Notification template keys (delivery/channel choice is NOT made here). */
const ADMISSION_NOTIFICATIONS = Object.freeze({
  OFFER: 'admission.offer',                            // Offer email
  PAYMENT_CONFIRMATION: 'admission.payment.confirmation', // Payment confirmation
  ADMISSION_CONFIRMATION: 'admission.confirmation',    // Admission confirmation
  FIRST_DAY_INFORMATION: 'admission.first_day',        // First day information
  GUARDIAN_CREDENTIALS: 'admission.guardian.credentials', // Guardian credentials
});

/** Audit action names (audit is separate from the Admission Timeline). */
const ADMISSION_AUDIT = Object.freeze({
  ENQUIRY_CREATED: 'admission.enquiry.created',
  APPLICATION_SUBMITTED: 'admission.application.submitted',
  ASSESSMENT_SCHEDULED: 'admission.assessment.scheduled',
  ASSESSMENT_EVALUATED: 'admission.assessment.evaluated',
  OFFER_GENERATED: 'admission.offer.generated',
  OFFER_ACCEPTED: 'admission.offer.accepted',
  SEAT_RESERVED: 'admission.seat.reserved',
  PAYMENT_RECORDED: 'admission.payment.recorded',
  ADMISSION_COMPLETED: 'admission.completed',
});

module.exports = { ADMISSION_EVENTS, ADMISSION_NOTIFICATIONS, ADMISSION_AUDIT };
