'use strict';

const { newBaseEntity } = require('../../domain/entities/BaseEntity');
const { systemContext } = require('../../shared/context/RequestContext');
const { DEMO_SCHOOL_ID, DEMO_CAMPUS_ID, DEMO_ACADEMIC_YEAR_ID } = require('../../shared/constants');
const { RelationshipState } = require('./entities');

/**
 * Seed Fee Relationships across every posture, so the Accountant worklist and the
 * Principal's attention surface both tell a full story with no database. Each
 * relationship is paired with a workflow run (subject = relationship id) so the
 * thin client's action buttons are driven by real allowed-command state.
 *
 * One relationship (Aarav) is billed to the demo Guardian account, so the Parent
 * portal shows a real, live fee relationship.
 *
 * @param {import('../../database/InMemoryStore').InMemoryStore} store
 */
function seedFees(store) {
  const ctx = systemContext(DEMO_SCHOOL_ID, { campusId: DEMO_CAMPUS_ID, academicYearId: DEMO_ACADEMIC_YEAR_ID });
  const NOW = '2026-01-01T00:00:00.000Z';
  const base = (id, over) => ({ ...newBaseEntity(ctx, { id, now: NOW }), ...over });
  const dateAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
  const isoAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString(); };
  const TERM = 'Term 1 · 2026-27';
  const FEE = 45000;

  const rels = [
    // Billed to the demo Guardian account → visible in the Parent portal. Reminded once.
    base('fee-1', {
      studentId: 'stu-5a-1', studentName: 'Aarav Sharma', grade: '5', section: 'A',
      guardianUserId: 'user-guardian', guardianName: 'Mike Guardian', term: TERM,
      feeAmount: FEE, waiverAmount: 0, paidAmount: 0, dueDate: dateAgo(5),
      state: RelationshipState.REMINDER, reminderCount: 1, lastReminderAt: isoAgo(2),
      followUpAt: null, proposedConcession: null, concession: null, escalationNote: null,
      payments: [], settledAt: null, settleReason: null,
    }),
    // Overdue, no reminder yet → a gentle reminder is due.
    base('fee-2', {
      studentId: 'stu-5a-4', studentName: 'Ananya Iyer', grade: '5', section: 'A',
      guardianUserId: 'gu-iyer', guardianName: 'Sunita Iyer', term: TERM,
      feeAmount: FEE, waiverAmount: 0, paidAmount: 0, dueDate: dateAgo(9),
      state: RelationshipState.AWAITING, reminderCount: 0, lastReminderAt: null,
      followUpAt: null, proposedConcession: null, concession: null, escalationNote: null,
      payments: [], settledAt: null, settleReason: null,
    }),
    // Reminded 10 days ago, still quiet → awaiting a personal follow-up.
    base('fee-3', {
      studentId: 'stu-6a-1', studentName: 'Advait Kulkarni', grade: '6', section: 'A',
      guardianUserId: 'gu-kulkarni', guardianName: 'Rajesh Kulkarni', term: TERM,
      feeAmount: FEE, waiverAmount: 0, paidAmount: 0, dueDate: dateAgo(20),
      state: RelationshipState.REMINDER, reminderCount: 2, lastReminderAt: isoAgo(10),
      followUpAt: null, proposedConcession: null, concession: null, escalationNote: null,
      payments: [], settledAt: null, settleReason: null,
    }),
    // A hardship concession proposed by the Accountant → the Principal's decision.
    base('fee-4', {
      studentId: 'stu-5a-5', studentName: 'Vivaan Reddy', grade: '5', section: 'A',
      guardianUserId: 'gu-reddy', guardianName: 'Anil Reddy', term: TERM,
      feeAmount: FEE, waiverAmount: 0, paidAmount: 0, dueDate: dateAgo(25),
      state: RelationshipState.ESCALATED, reminderCount: 2, lastReminderAt: isoAgo(12), followUpAt: isoAgo(6),
      proposedConcession: { type: 'waiver', value: 50, note: 'Hardship — parent job loss', proposedBy: 'user-accountant', proposedAt: isoAgo(1) },
      concession: null, escalationNote: null, payments: [], settledAt: null, settleReason: null,
    }),
    // An instalment plan agreed and part-paid → a concession in place.
    base('fee-5', {
      studentId: 'stu-5a-7', studentName: 'Kabir Nair', grade: '5', section: 'A',
      guardianUserId: 'gu-nair', guardianName: 'Meena Nair', term: TERM,
      feeAmount: FEE, waiverAmount: 0, paidAmount: 15000, dueDate: dateAgo(15),
      state: RelationshipState.CONCESSION, reminderCount: 1, lastReminderAt: isoAgo(18), followUpAt: isoAgo(14),
      proposedConcession: null,
      concession: { type: 'installment_plan', value: 3, approvedBy: 'user-principal', approvedAt: isoAgo(3), reason: 'Agreed a 3-instalment plan' },
      escalationNote: null,
      payments: [{ amount: 15000, method: 'upi', reference: 'UPI-4471', receiptNo: 'RCPT-T12627-001', at: isoAgo(3), recordedBy: 'user-accountant' }],
      settledAt: null, settleReason: null,
    }),
    // Paid in full → settled, healthy again.
    base('fee-6', {
      studentId: 'stu-5a-2', studentName: 'Diya Menon', grade: '5', section: 'A',
      guardianUserId: 'gu-menon', guardianName: 'Deepa Menon', term: TERM,
      feeAmount: FEE, waiverAmount: 0, paidAmount: FEE, dueDate: dateAgo(8),
      state: RelationshipState.SETTLED, reminderCount: 1, lastReminderAt: isoAgo(9), followUpAt: null,
      proposedConcession: null, concession: null, escalationNote: null,
      payments: [{ amount: FEE, method: 'bank_transfer', reference: 'NEFT-90021', receiptNo: 'RCPT-T12627-001', at: isoAgo(4), recordedBy: 'user-accountant' }],
      settledAt: isoAgo(4), settleReason: 'paid_in_full',
    }),
  ];
  store.seed('fee_relationships', rels);

  // Matching workflow runs so allowed-command state drives the thin-client UI.
  const runs = rels.map((rel) => base(`fee-run-${rel.id}`, {
    definitionId: 'fee-relationship',
    version: 1,
    state: rel.state,
    runStatus: rel.state === RelationshipState.SETTLED ? 'completed' : 'running',
    subjectId: rel.id,
    data: {},
    history: [{ at: NOW, command: 'SEED', from: 'NONE', to: rel.state, actorId: null }],
  }));
  store.seed('workflow_runs', runs);
}

module.exports = { seedFees };
