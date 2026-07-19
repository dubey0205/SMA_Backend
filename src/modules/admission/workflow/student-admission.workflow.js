'use strict';

const AppError = require('../../../shared/http/AppError');
const { AdmissionState } = require('../entities');
const { ADMISSION_EVENTS, ADMISSION_NOTIFICATIONS, ADMISSION_AUDIT } = require('../events');

/**
 * Student Admission — the workflow definition (Workflow 1).
 *
 * This declares the journey as a state machine. The engine is the only thing
 * that may move a run between states, so the approved sequence is ENFORCED:
 *
 *   ENQUIRY → APPLICATION_SUBMITTED → [ASSESSMENT_SCHEDULED → ASSESSMENT_COMPLETED]
 *           → OFFERED → OFFER_ACCEPTED (seat reserved) → PAYMENT_RECEIVED → COMPLETED
 *
 * Locked decisions embodied here:
 *  - **FD-003** — the Offer reserves nothing; the seat is reserved on
 *    ACCEPT_OFFER together with the token payment (where configured).
 *  - **FD-004** — whether an assessment is required comes from configuration.
 *  - **FD-006** — the waiting list is part of this workflow (offers may be made
 *    beyond capacity; a full grade fails at reservation — see CR-2).
 *  - **FD-007** — documents carry their own state.
 *  - **FD-008** — the Admission Timeline is created automatically at enquiry.
 *  - A **Student is created only at COMPLETE_ADMISSION**, never before.
 *
 * Actions contain NO business rules of their own: they call services, then
 * report what changed, which events to publish, and what to notify/audit.
 */

/** Resolve tenant admission configuration or refuse to run (policy is data). */
function requireConfig(services, ctx) {
  const config = services.config.forTenant(ctx);
  if (!config) {
    throw new AppError('This school has no admission configuration', 409, 'ADMISSION_NOT_CONFIGURED');
  }
  return config;
}

/** Notifications before an account exists are addressed to the applicant. */
const applicantRecipient = (applicantId) => `applicant:${applicantId}`;

const studentAdmissionWorkflow = {
  id: 'student-admission',
  version: 1,
  terminalStates: [AdmissionState.COMPLETED, AdmissionState.OFFER_EXPIRED, AdmissionState.REJECTED],

  transitions: {
    // ── Start ────────────────────────────────────────────────────────────────
    NONE: {
      CREATE_ENQUIRY: {
        to: AdmissionState.ENQUIRY,
        async action({ ctx, payload, services }) {
          const config = requireConfig(services, ctx);

          const applicant = await services.applicantService.createFromEnquiry(ctx, payload, config);
          const admission = await services.admissionService.open(
            ctx, { applicantId: applicant.id, gradeApplyingFor: payload.gradeApplyingFor }, config,
          );

          // FD-008 — the Timeline is created automatically with the admission.
          await services.timelineService.createFor(ctx, admission.id);
          await services.timelineService.append(ctx, admission.id, {
            event: ADMISSION_EVENTS.APPLICANT_CREATED,
            summary: `Enquiry received for ${applicant.firstName} ${applicant.lastName} (grade ${admission.gradeApplyingFor}).`,
          });

          services.audit.record(ctx, {
            action: ADMISSION_AUDIT.ENQUIRY_CREATED,
            entity: 'Admission', entityId: admission.id,
            after: { applicantId: applicant.id, grade: admission.gradeApplyingFor },
          });

          return {
            subjectId: admission.id,
            data: { applicantId: applicant.id, admissionId: admission.id },
            events: [{ name: ADMISSION_EVENTS.APPLICANT_CREATED, payload: { applicantId: applicant.id, admissionId: admission.id } }],
            result: { admissionId: admission.id, applicantId: applicant.id, assessmentRequired: admission.assessmentRequired },
          };
        },
      },
    },

    // ── Application ──────────────────────────────────────────────────────────
    [AdmissionState.ENQUIRY]: {
      SUBMIT_APPLICATION: {
        to: AdmissionState.APPLICATION_SUBMITTED,
        async action({ ctx, run, payload, services }) {
          const admission = await services.admissionService.getById(ctx, run.subjectId);
          await services.applicantService.submitApplication(ctx, admission.applicantId, payload);
          await services.admissionService.setState(ctx, admission.id, AdmissionState.APPLICATION_SUBMITTED);

          await services.timelineService.append(ctx, admission.id, {
            event: ADMISSION_EVENTS.APPLICATION_SUBMITTED,
            summary: 'Application submitted with supporting documents.',
          });
          services.audit.record(ctx, {
            action: ADMISSION_AUDIT.APPLICATION_SUBMITTED,
            entity: 'Applicant', entityId: admission.applicantId,
          });

          return {
            events: [{ name: ADMISSION_EVENTS.APPLICATION_SUBMITTED, payload: { admissionId: admission.id, applicantId: admission.applicantId } }],
            result: { admissionId: admission.id, assessmentRequired: admission.assessmentRequired },
          };
        },
      },
    },

    // ── Assessment (only when configuration requires it — FD-004) ────────────
    [AdmissionState.APPLICATION_SUBMITTED]: {
      SCHEDULE_ASSESSMENT: {
        to: AdmissionState.ASSESSMENT_SCHEDULED,
        async guard({ ctx, run, services }) {
          const admission = await services.admissionService.getById(ctx, run.subjectId);
          if (!admission.assessmentRequired) {
            throw new AppError('This admission does not require an assessment', 409, 'ASSESSMENT_NOT_REQUIRED');
          }
        },
        async action({ ctx, run, payload, services }) {
          const admission = await services.admissionService.getById(ctx, run.subjectId);
          await services.admissionService.scheduleAssessment(ctx, admission.id, payload);
          await services.admissionService.setState(ctx, admission.id, AdmissionState.ASSESSMENT_SCHEDULED);

          await services.timelineService.append(ctx, admission.id, {
            event: ADMISSION_EVENTS.ASSESSMENT_SCHEDULED,
            summary: `Assessment scheduled for ${payload.scheduledAt}.`,
          });
          services.audit.record(ctx, {
            action: ADMISSION_AUDIT.ASSESSMENT_SCHEDULED, entity: 'Admission', entityId: admission.id, after: payload,
          });

          return { events: [{ name: ADMISSION_EVENTS.ASSESSMENT_SCHEDULED, payload: { admissionId: admission.id, scheduledAt: payload.scheduledAt } }] };
        },
      },
      GENERATE_OFFER: {
        to: AdmissionState.OFFERED,
        async guard({ ctx, run, services }) {
          const admission = await services.admissionService.getById(ctx, run.subjectId);
          if (admission.assessmentRequired) {
            throw new AppError('An assessment is required before an offer can be generated', 409, 'ASSESSMENT_REQUIRED');
          }
        },
        action: generateOfferAction,
      },
    },

    [AdmissionState.ASSESSMENT_SCHEDULED]: {
      EVALUATE_ASSESSMENT: {
        to: AdmissionState.ASSESSMENT_COMPLETED,
        async action({ ctx, run, payload, services }) {
          const admission = await services.admissionService.getById(ctx, run.subjectId);
          await services.admissionService.recordAssessment(ctx, admission.id, payload);
          await services.admissionService.setState(ctx, admission.id, AdmissionState.ASSESSMENT_COMPLETED);

          await services.timelineService.append(ctx, admission.id, {
            event: ADMISSION_EVENTS.ASSESSMENT_COMPLETED,
            summary: `Assessment completed (outcome: ${payload.outcome}).`,
          });
          services.audit.record(ctx, {
            action: ADMISSION_AUDIT.ASSESSMENT_EVALUATED, entity: 'Admission', entityId: admission.id, after: payload,
          });

          return { events: [{ name: ADMISSION_EVENTS.ASSESSMENT_COMPLETED, payload: { admissionId: admission.id, outcome: payload.outcome } }] };
        },
      },
    },

    [AdmissionState.ASSESSMENT_COMPLETED]: {
      GENERATE_OFFER: { to: AdmissionState.OFFERED, action: generateOfferAction },
    },

    // ── Offer → acceptance (seat is reserved HERE, per FD-003) ───────────────
    [AdmissionState.OFFERED]: {
      ACCEPT_OFFER: {
        to: AdmissionState.OFFER_ACCEPTED,
        async action({ ctx, run, payload, services }) {
          const config = requireConfig(services, ctx);
          const admission = await services.admissionService.getById(ctx, run.subjectId);

          const offer = await services.offerService.getByAdmission(ctx, admission.id);
          if (!offer) throw AppError.notFound('Offer');

          // FD-003 — acceptance requires the token payment where one is configured.
          const tokenAmount = config.tokenAmount || 0;
          if (tokenAmount > 0) {
            const token = payload.tokenPayment;
            if (!token || Number(token.amount) !== Number(tokenAmount)) {
              throw new AppError(
                'A token payment is required to accept this offer',
                422, 'TOKEN_PAYMENT_REQUIRED', { expected: tokenAmount, received: token ? token.amount : null },
              );
            }
          }

          await services.offerService.accept(ctx, offer); // rejects expired offers

          // Only now does a seat come into existence.
          const seat = await services.seatService.reserve(
            ctx, { admissionId: admission.id, grade: admission.gradeApplyingFor }, config,
          );

          await services.admissionService.setState(ctx, admission.id, AdmissionState.OFFER_ACCEPTED, {
            offerId: offer.id,
            seatReservationId: seat.id,
            tokenPayment: tokenAmount > 0
              ? { amount: Number(payload.tokenPayment.amount), reference: payload.tokenPayment.reference, receivedAt: seat.reservedAt }
              : null,
          });

          await services.timelineService.append(ctx, admission.id, {
            event: ADMISSION_EVENTS.SEAT_RESERVED,
            summary: `Offer accepted and seat reserved for grade ${admission.gradeApplyingFor}.`,
          });
          services.audit.record(ctx, { action: ADMISSION_AUDIT.OFFER_ACCEPTED, entity: 'Offer', entityId: offer.id });
          services.audit.record(ctx, { action: ADMISSION_AUDIT.SEAT_RESERVED, entity: 'SeatReservation', entityId: seat.id });

          return {
            data: { offerId: offer.id, seatReservationId: seat.id },
            events: [
              { name: ADMISSION_EVENTS.OFFER_ACCEPTED, payload: { admissionId: admission.id, offerId: offer.id } },
              { name: ADMISSION_EVENTS.SEAT_RESERVED, payload: { admissionId: admission.id, seatReservationId: seat.id, grade: admission.gradeApplyingFor } },
            ],
            result: { seatReservationId: seat.id, admissionFeeAmount: offer.admissionFeeAmount },
          };
        },
      },
      EXPIRE_OFFER: {
        to: AdmissionState.OFFER_EXPIRED,
        async action({ ctx, run, services }) {
          const admission = await services.admissionService.getById(ctx, run.subjectId);
          const offer = await services.offerService.getByAdmission(ctx, admission.id);
          if (offer) await services.offerService.expire(ctx, offer);
          await services.admissionService.setState(ctx, admission.id, AdmissionState.OFFER_EXPIRED);

          await services.timelineService.append(ctx, admission.id, {
            event: ADMISSION_EVENTS.OFFER_EXPIRED, summary: 'Offer expired without acceptance.',
          });
          return { events: [{ name: ADMISSION_EVENTS.OFFER_EXPIRED, payload: { admissionId: admission.id } }] };
        },
      },
    },

    // ── Payment ──────────────────────────────────────────────────────────────
    [AdmissionState.OFFER_ACCEPTED]: {
      RECEIVE_PAYMENT: {
        to: AdmissionState.PAYMENT_RECEIVED,
        async action({ ctx, run, payload, services }) {
          const admission = await services.admissionService.getById(ctx, run.subjectId);
          const offer = await services.offerService.getByAdmission(ctx, admission.id);
          if (!offer) throw AppError.notFound('Offer');

          await services.admissionService.recordPayment(ctx, admission.id, payload, offer);
          await services.admissionService.setState(ctx, admission.id, AdmissionState.PAYMENT_RECEIVED);

          await services.timelineService.append(ctx, admission.id, {
            event: ADMISSION_EVENTS.PAYMENT_RECEIVED,
            summary: `Admission fee received (reference ${payload.reference}).`,
          });
          services.audit.record(ctx, {
            action: ADMISSION_AUDIT.PAYMENT_RECORDED, entity: 'Admission', entityId: admission.id,
            after: { amount: payload.amount, reference: payload.reference },
          });

          await services.notifications.notify(ctx, {
            recipientId: applicantRecipient(admission.applicantId),
            templateKey: ADMISSION_NOTIFICATIONS.PAYMENT_CONFIRMATION,
            data: { amount: payload.amount, reference: payload.reference },
          });

          return { events: [{ name: ADMISSION_EVENTS.PAYMENT_RECEIVED, payload: { admissionId: admission.id, amount: payload.amount } }] };
        },
      },
    },

    // ── Completion: Applicant becomes a Student ──────────────────────────────
    [AdmissionState.PAYMENT_RECEIVED]: {
      COMPLETE_ADMISSION: {
        to: AdmissionState.COMPLETED,
        async action({ ctx, run, services }) {
          const config = requireConfig(services, ctx);
          const admissionId = run.subjectId;

          // Applicant → Student (only here, and only once).
          const { student, applicant } = await services.admissionService.completeAdmission(ctx, admissionId, config);

          // Guardian access (FD-001 identity model).
          const guardian = await services.guardianAccountService.createFor(ctx, { applicant, studentId: student.id });
          await services.admissionService.attachGuardianAccount(ctx, admissionId, guardian);

          await services.timelineService.append(ctx, admissionId, {
            event: ADMISSION_EVENTS.STUDENT_CREATED,
            summary: `Student created with admission number ${student.admissionNumber}, allocated to grade ${student.grade} section ${student.section}.`,
          });
          await services.timelineService.append(ctx, admissionId, {
            event: ADMISSION_EVENTS.ADMISSION_COMPLETED,
            summary: 'Admission completed — ready for first day.',
          });

          services.audit.record(ctx, {
            action: ADMISSION_AUDIT.ADMISSION_COMPLETED, entity: 'Student', entityId: student.id,
            after: { admissionNumber: student.admissionNumber, grade: student.grade, section: student.section },
          });

          // Notifications are raised as events only — never sent from here.
          await services.notifications.notify(ctx, {
            recipientId: guardian.userId, templateKey: ADMISSION_NOTIFICATIONS.ADMISSION_CONFIRMATION,
            data: { admissionNumber: student.admissionNumber, grade: student.grade, section: student.section },
          });
          await services.notifications.notify(ctx, {
            recipientId: guardian.userId, templateKey: ADMISSION_NOTIFICATIONS.GUARDIAN_CREDENTIALS,
            data: { email: guardian.email, reusedAccount: guardian.reusedAccount },
          });
          await services.notifications.notify(ctx, {
            recipientId: guardian.userId, templateKey: ADMISSION_NOTIFICATIONS.FIRST_DAY_INFORMATION,
            data: { grade: student.grade, section: student.section },
          });

          return {
            data: { studentId: student.id, guardianUserId: guardian.userId },
            events: [
              { name: ADMISSION_EVENTS.STUDENT_CREATED, payload: { admissionId, studentId: student.id, admissionNumber: student.admissionNumber } },
              { name: ADMISSION_EVENTS.GUARDIAN_ACCOUNT_CREATED, payload: { admissionId, userId: guardian.userId, guardianProfileId: guardian.guardianProfileId } },
              { name: ADMISSION_EVENTS.ADMISSION_COMPLETED, payload: { admissionId, studentId: student.id } },
            ],
            result: {
              studentId: student.id,
              admissionNumber: student.admissionNumber,
              classAllocation: { grade: student.grade, section: student.section },
              guardianUserId: guardian.userId,
              firstDayReady: true,
            },
          };
        },
      },
    },
  },
};

/** Shared by both paths into OFFERED (with and without an assessment). */
async function generateOfferAction({ ctx, run, services }) {
  const config = requireConfig(services, ctx);
  const admission = await services.admissionService.getById(ctx, run.subjectId);

  const offer = await services.offerService.generate(
    ctx, { admissionId: admission.id, applicantId: admission.applicantId }, config,
  );
  await services.admissionService.setState(ctx, admission.id, AdmissionState.OFFERED, { offerId: offer.id });

  await services.timelineService.append(ctx, admission.id, {
    event: ADMISSION_EVENTS.OFFER_GENERATED,
    summary: `Offer issued, valid until ${offer.expiresAt}.`,
  });
  services.audit.record(ctx, {
    action: ADMISSION_AUDIT.OFFER_GENERATED, entity: 'Offer', entityId: offer.id,
    after: { expiresAt: offer.expiresAt, admissionFeeAmount: offer.admissionFeeAmount },
  });

  await services.notifications.notify(ctx, {
    recipientId: applicantRecipient(admission.applicantId),
    templateKey: ADMISSION_NOTIFICATIONS.OFFER,
    data: { expiresAt: offer.expiresAt, tokenAmount: offer.tokenAmount, admissionFeeAmount: offer.admissionFeeAmount },
  });

  return {
    data: { offerId: offer.id },
    events: [{ name: ADMISSION_EVENTS.OFFER_GENERATED, payload: { admissionId: admission.id, offerId: offer.id, expiresAt: offer.expiresAt } }],
    result: { offerId: offer.id, expiresAt: offer.expiresAt, tokenAmount: offer.tokenAmount },
  };
}

module.exports = { studentAdmissionWorkflow };
