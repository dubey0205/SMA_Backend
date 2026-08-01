'use strict';

const BaseService = require('../../../shared/service/BaseService');
const { AdmissionState, DocumentState, OfferStatus } = require('../entities');

/**
 * AdmissionAttentionService — answers "what needs the Principal's attention?"
 * from the admission workflow.
 *
 * Design rules honoured here:
 *  - **Workflow state, not database counts.** Every card is derived from the
 *    state a workflow run is sitting in, and how long it has been there (from the
 *    run's own transition history) — not from ad-hoc table tallies.
 *  - **The backend decides urgency.** Ranking, thresholds and "is this actionable"
 *    are computed here so the frontend only renders.
 *  - **Only admission data.** No attendance, fees or assessment data is invented.
 *
 * Each card either **requires an action** or **acknowledges one** — nothing is
 * included merely because it can be counted.
 */

const URGENCY_RANK = { critical: 0, high: 1, normal: 2, info: 3 };

class AdmissionAttentionService extends BaseService {
  /**
   * @param {object} deps
   * @param {import('../repositories/interfaces').IAdmissionRepository} deps.admissionRepository
   * @param {import('../repositories/interfaces').IApplicantRepository} deps.applicantRepository
   * @param {import('../repositories/interfaces').IOfferRepository} deps.offerRepository
   * @param {import('../repositories/interfaces').IAdmissionTimelineRepository} deps.timelineRepository
   * @param {import('../../../workflow-engine/WorkflowRunRepository')} deps.runRepository
   * @param {import('../../../workflow-engine/WorkflowFailureRepository')} deps.failureRepository
   * @param {import('../admission.config').AdmissionConfigProvider} deps.config
   */
  constructor({ admissionRepository, applicantRepository, offerRepository, timelineRepository, runRepository, failureRepository, config, logger }) {
    super({ logger });
    this.admissions = admissionRepository;
    this.applicants = applicantRepository;
    this.offers = offerRepository;
    this.timelines = timelineRepository;
    this.runs = runRepository;
    this.failures = failureRepository;
    this.config = config;
  }

  /**
   * Build the admission contribution to the attention dashboard.
   * @param {import('../../../shared/context/RequestContext').RequestContext} ctx
   * @param {Date} [now]
   */
  async collect(ctx, now = new Date()) {
    const settings = (this.config.forTenant(ctx) || {}).attention || {};
    const {
      offerExpiringWithinDays = 3,
      decisionOverdueAfterDays = 3,
      seatHeldOverdueAfterDays = 5,
      recentActivityLimit = 15,
    } = settings;

    const [admissions, applicants, offers, runs, failures, timelines] = await Promise.all([
      this.admissions.list(ctx, { limit: 10000 }).then((r) => r.items),
      this.applicants.list(ctx, { limit: 10000 }).then((r) => r.items),
      this.offers.list(ctx, { limit: 10000 }).then((r) => r.items),
      this.runs.list(ctx, { limit: 10000 }).then((r) => r.items),
      this.failures.recent(ctx, 20),
      this.timelines.list(ctx, { limit: 10000 }).then((r) => r.items),
    ]);

    const applicantById = new Map(applicants.map((a) => [a.id, a]));
    const offerByAdmission = new Map(offers.map((o) => [o.admissionId, o]));
    const runBySubject = new Map(runs.filter((r) => r.subjectId).map((r) => [r.subjectId, r]));

    /** How long the run has been sitting in its current state. */
    const waitingSince = (admissionId) => {
      const run = runBySubject.get(admissionId);
      const last = run && run.history && run.history.length ? run.history[run.history.length - 1].at : null;
      return last;
    };
    const daysSince = (iso) => (iso ? Math.floor((now.getTime() - new Date(iso).getTime()) / 86400000) : 0);

    const describe = (admission) => {
      const applicant = applicantById.get(admission.applicantId);
      const since = waitingSince(admission.id);
      return {
        admissionId: admission.id,
        applicantName: applicant ? `${applicant.firstName} ${applicant.lastName}` : 'Unknown applicant',
        grade: admission.gradeApplyingFor,
        state: admission.admissionState,
        waitingSince: since,
        waitingDays: daysSince(since),
      };
    };

    const byOldestFirst = (a, b) => b.waitingDays - a.waitingDays;

    // ── 1. Admissions awaiting the Principal's decision ──────────────────────
    // Ready for an offer decision: application in, and assessment done when required.
    const awaitingDecision = admissions
      .filter((a) =>
        a.admissionState === AdmissionState.ASSESSMENT_COMPLETED ||
        (a.admissionState === AdmissionState.APPLICATION_SUBMITTED && !a.assessmentRequired))
      .map(describe)
      .sort(byOldestFirst);

    // ── 2. Offers awaiting acceptance ────────────────────────────────────────
    const awaitingAcceptance = admissions
      .filter((a) => a.admissionState === AdmissionState.OFFERED)
      .map((a) => {
        const offer = offerByAdmission.get(a.id);
        return {
          ...describe(a),
          expiresAt: offer ? offer.expiresAt : null,
          daysToExpiry: offer ? Math.ceil((new Date(offer.expiresAt).getTime() - now.getTime()) / 86400000) : null,
        };
      })
      .sort((x, y) => (x.daysToExpiry ?? 999) - (y.daysToExpiry ?? 999));

    // ── 3. Offers expiring soon (or already lapsed while still open) ─────────
    const expiringSoon = awaitingAcceptance.filter(
      (o) => o.daysToExpiry !== null && o.daysToExpiry <= offerExpiringWithinDays,
    );

    // ── 4. Seats held while the admission is unfinished ──────────────────────
    // NOTE: seat reservations have no expiry — no such business rule exists, and
    // none is invented here. What IS actionable is a seat held on an admission
    // that has not completed.
    const seatsHeld = admissions
      .filter((a) => a.admissionState === AdmissionState.OFFER_ACCEPTED || a.admissionState === AdmissionState.PAYMENT_RECEIVED)
      .map((a) => ({ ...describe(a), awaitingPayment: a.admissionState === AdmissionState.OFFER_ACCEPTED }))
      .sort(byOldestFirst);

    // ── 5. Documents pending verification (FD-007 per-document lifecycle) ────
    const openDocStates = new Set([DocumentState.SUBMITTED, DocumentState.UNDER_REVIEW]);
    const activeApplicantIds = new Set(
      admissions.filter((a) => a.admissionState !== AdmissionState.COMPLETED).map((a) => a.applicantId),
    );
    const documentsPending = applicants
      .filter((ap) => activeApplicantIds.has(ap.id))
      .map((ap) => ({
        applicantId: ap.id,
        applicantName: `${ap.firstName} ${ap.lastName}`,
        pending: (ap.documents || []).filter((d) => openDocStates.has(d.state)).map((d) => d.key),
      }))
      .filter((x) => x.pending.length > 0);

    // ── 6/7. Completions today and this month (from run history) ────────────
    const completionDates = runs
      .flatMap((r) => (r.history || []).filter((h) => h.to === AdmissionState.COMPLETED).map((h) => h.at))
      .filter(Boolean);
    const isSameDay = (iso) => new Date(iso).toDateString() === now.toDateString();
    const isSameMonth = (iso) => {
      const d = new Date(iso);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    };
    const completedToday = completionDates.filter(isSameDay).length;
    const completedThisMonth = completionDates.filter(isSameMonth).length;

    // ── 8. Workflow failures (admission runs only — the failure store is shared) ─
    const failureItems = failures
      .filter((f) => !f.definitionId || f.definitionId === 'student-admission')
      .map((f) => ({
      admissionId: f.subjectId,
      command: f.command,
      fromState: f.fromState,
      code: f.code,
      message: f.message,
      failedAt: f.failedAt,
    }));

    // ── 9. Recent activity (the admission timelines) ────────────────────────
    const admissionById = new Map(admissions.map((a) => [a.id, a]));
    const activity = timelines
      .flatMap((t) => (t.entries || []).map((e) => ({
        at: e.at,
        event: e.event,
        summary: e.summary,
        admissionId: t.admissionId,
        applicantName: (() => {
          const adm = admissionById.get(t.admissionId);
          const ap = adm && applicantById.get(adm.applicantId);
          return ap ? `${ap.firstName} ${ap.lastName}` : null;
        })(),
      })))
      .sort((a, b) => String(b.at).localeCompare(String(a.at)))
      .slice(0, recentActivityLimit);

    // ── Cards, each requiring or acknowledging an action ────────────────────
    const cards = [
      {
        key: 'offers_expiring_soon',
        title: 'Offers expiring soon',
        urgency: expiringSoon.length ? 'critical' : 'info',
        actionRequired: expiringSoon.length > 0,
        count: expiringSoon.length,
        items: expiringSoon,
        action: 'Contact the family before the offer lapses',
        emptyMessage: 'No offers are close to expiry.',
      },
      {
        key: 'workflow_failures',
        title: 'Workflow failures',
        urgency: failureItems.length ? 'critical' : 'info',
        actionRequired: failureItems.length > 0,
        count: failureItems.length,
        items: failureItems,
        action: 'Review what blocked these admissions',
        emptyMessage: 'No admissions are blocked.',
      },
      {
        key: 'admissions_awaiting_decision',
        title: 'Admissions awaiting your decision',
        urgency: awaitingDecision.some((a) => a.waitingDays >= decisionOverdueAfterDays) ? 'critical' : (awaitingDecision.length ? 'high' : 'info'),
        actionRequired: awaitingDecision.length > 0,
        count: awaitingDecision.length,
        items: awaitingDecision,
        action: 'Generate an offer, or hold',
        emptyMessage: 'No admissions are waiting on you.',
      },
      {
        key: 'seats_held_awaiting_completion',
        title: 'Seats held, admission unfinished',
        urgency: seatsHeld.some((s) => s.waitingDays >= seatHeldOverdueAfterDays) ? 'high' : (seatsHeld.length ? 'normal' : 'info'),
        actionRequired: seatsHeld.length > 0,
        count: seatsHeld.length,
        items: seatsHeld,
        action: 'Chase the outstanding fee or complete the admission',
        emptyMessage: 'No seats are held on unfinished admissions.',
        note: 'Seat reservations do not expire — no such policy is defined.',
      },
      {
        key: 'documents_pending_verification',
        title: 'Documents pending verification',
        urgency: documentsPending.length ? 'normal' : 'info',
        actionRequired: documentsPending.length > 0,
        count: documentsPending.length,
        items: documentsPending,
        action: 'Verify or request corrections',
        emptyMessage: 'No documents are waiting for verification.',
      },
      {
        key: 'offers_awaiting_acceptance',
        title: 'Offers awaiting acceptance',
        urgency: awaitingAcceptance.length ? 'normal' : 'info',
        actionRequired: false,
        count: awaitingAcceptance.length,
        items: awaitingAcceptance,
        action: 'Awaiting the family — no action needed yet',
        emptyMessage: 'No offers are outstanding.',
      },
      {
        key: 'admissions_completed',
        title: 'Admissions completed',
        urgency: 'info',
        actionRequired: false,
        count: completedToday,
        items: [],
        summary: { today: completedToday, thisMonth: completedThisMonth },
        action: 'Acknowledged — nothing to do',
        emptyMessage: 'No admissions completed yet.',
      },
    ];

    cards.sort((a, b) =>
      URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] ||
      Number(b.actionRequired) - Number(a.actionRequired) ||
      b.count - a.count);

    return {
      source: 'admission',
      cards,
      activity,
      totals: {
        actionRequired: cards.filter((c) => c.actionRequired).reduce((sum, c) => sum + c.count, 0),
        completedToday,
        completedThisMonth,
      },
    };
  }
}

module.exports = AdmissionAttentionService;
