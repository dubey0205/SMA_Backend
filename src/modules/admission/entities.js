'use strict';

/**
 * Admission domain objects — exactly the six approved by the founder, plus the
 * Student the workflow creates. No other entities are introduced.
 *
 *   Applicant · Admission · Offer · SeatReservation · AdmissionTimeline · GuardianProfile
 *
 * Notes on deliberate non-entities:
 *  - **Documents** are modelled as a collection INSIDE the Applicant, each with
 *    its own state (FD-007 — never a boolean), rather than a separate entity.
 *  - **Assessment** is modelled as fields on the Admission (the journey record).
 *  - **Payments** are recorded on the Admission; a real Payment/Invoice aggregate
 *    belongs to the future finance module.
 *  - **GuardianProfile** is the existing identity `guardians` record (FD-001:
 *    User → Role=Guardian → Guardian Profile → Relationship). It is reused, not
 *    duplicated here.
 *  - **Student** is created only on successful admission (never before).
 *
 * Every object extends the platform BaseEntity contract (tenant + audit +
 * workflow provenance).
 *
 * @typedef {import('../../domain/entities/BaseEntity').BaseEntity} BaseEntity
 */

/** Lifecycle of one required document (FD-007). `EXPIRED` is reserved for future use. */
const DocumentState = Object.freeze({
  PENDING: 'pending',
  SUBMITTED: 'submitted',
  UNDER_REVIEW: 'under_review',
  VERIFIED: 'verified',
  REJECTED: 'rejected',
  EXPIRED: 'expired',
});

/** Where the applicant is in their conversion to a Student. */
const ApplicantStatus = Object.freeze({
  ENQUIRY: 'enquiry',
  APPLIED: 'applied',
  ADMITTED: 'admitted',
  REJECTED: 'rejected',
});

/** Workflow states of the admission journey (mirrors the workflow definition). */
const AdmissionState = Object.freeze({
  ENQUIRY: 'ENQUIRY',
  APPLICATION_SUBMITTED: 'APPLICATION_SUBMITTED',
  ASSESSMENT_SCHEDULED: 'ASSESSMENT_SCHEDULED',
  ASSESSMENT_COMPLETED: 'ASSESSMENT_COMPLETED',
  OFFERED: 'OFFERED',
  OFFER_ACCEPTED: 'OFFER_ACCEPTED',
  PAYMENT_RECEIVED: 'PAYMENT_RECEIVED',
  COMPLETED: 'COMPLETED',
  OFFER_EXPIRED: 'OFFER_EXPIRED',
  REJECTED: 'REJECTED',
});

const OfferStatus = Object.freeze({
  ISSUED: 'issued',
  ACCEPTED: 'accepted',
  DECLINED: 'declined',
  EXPIRED: 'expired',
});

const SeatStatus = Object.freeze({
  RESERVED: 'reserved',
  RELEASED: 'released',
});

/**
 * @typedef {BaseEntity & {
 *   firstName: string, lastName: string, dateOfBirth: string,
 *   gradeApplyingFor: string,
 *   guardian: { firstName: string, lastName: string, email: string, phone?: string, relationship: string },
 *   documents: Array<{ key: string, state: string, note?: string, updatedAt?: string }>,
 *   applicantStatus: string,
 *   source?: string
 * }} Applicant
 *
 * @typedef {BaseEntity & {
 *   applicantId: string,
 *   gradeApplyingFor: string,
 *   admissionState: string,
 *   assessmentRequired: boolean,
 *   assessment?: { scheduledAt?: string, completedAt?: string, outcome?: string, score?: number, evaluatedBy?: string },
 *   offerId?: string,
 *   seatReservationId?: string,
 *   tokenPayment?: { amount: number, reference: string, receivedAt: string },
 *   admissionFeePayment?: { amount: number, reference: string, receivedAt: string },
 *   studentId?: string,
 *   guardianUserId?: string,
 *   guardianProfileId?: string,
 *   admissionNumber?: string,
 *   classAllocation?: { grade: string, section: string },
 *   workflowRunId?: string
 * }} Admission
 *
 * @typedef {BaseEntity & {
 *   admissionId: string, applicantId: string,
 *   issuedAt: string, expiresAt: string, offerStatus: string,
 *   tokenAmount: number, admissionFeeAmount: number
 * }} Offer
 *
 * @typedef {BaseEntity & {
 *   admissionId: string, grade: string, reservedAt: string, seatStatus: string
 * }} SeatReservation
 *
 * @typedef {BaseEntity & {
 *   admissionId: string,
 *   entries: Array<{ at: string, event: string, summary: string, actorId?: string|null }>
 * }} AdmissionTimeline
 *
 * @typedef {BaseEntity & {
 *   admissionNumber: string, applicantId: string, admissionId: string,
 *   firstName: string, lastName: string, dateOfBirth: string,
 *   grade: string, section: string,
 *   guardianProfileId: string, enrollmentStatus: string
 * }} Student
 */

module.exports = { DocumentState, ApplicantStatus, AdmissionState, OfferStatus, SeatStatus };
