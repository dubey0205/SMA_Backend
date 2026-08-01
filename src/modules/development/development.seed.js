'use strict';

const { newBaseEntity } = require('../../domain/entities/BaseEntity');
const { systemContext } = require('../../shared/context/RequestContext');
const { DEMO_SCHOOL_ID, DEMO_CAMPUS_ID, DEMO_ACADEMIC_YEAR_ID } = require('../../shared/constants');
const { CaseState } = require('./entities');

/**
 * Seed Student Development so the workspace and Principal attention tell a full
 * growth story with no database: support cases across every posture, qualitative
 * observations (strengths & areas to grow), and growth timelines. Ishaan's
 * Attendance At-Risk flag (from the attendance seed) is deliberately left
 * unactioned so the hand-off — "students who could use support" — is live.
 *
 * @param {import('../../database/InMemoryStore').InMemoryStore} store
 */
function seedDevelopment(store) {
  const ctx = systemContext(DEMO_SCHOOL_ID, { campusId: DEMO_CAMPUS_ID, academicYearId: DEMO_ACADEMIC_YEAR_ID });
  const NOW = '2026-01-01T00:00:00.000Z';
  const base = (id, over) => ({ ...newBaseEntity(ctx, { id, now: NOW }), ...over });
  const dAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
  const dAhead = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const iso = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString(); };

  // ── Observations (qualitative, never scores) ────────────────────────────────
  store.seed('development_observations', [
    base('obs-1', { studentId: 'stu-5a-1', category: 'academic', note: 'Strong at mental maths — quick and confident.', sentiment: 'strength', sensitive: false, by: 'user-teacher' }),
    base('obs-2', { studentId: 'stu-5a-1', category: 'participation', note: 'Often helps peers who are stuck.', sentiment: 'strength', sensitive: false, by: 'user-teacher' }),
    base('obs-3', { studentId: 'stu-5a-5', category: 'academic', note: 'Finds reading comprehension difficult; needs support.', sentiment: 'concern', sensitive: false, by: 'user-teacher' }),
    base('obs-4', { studentId: 'stu-5a-2', category: 'participation', note: 'Growing in class confidence this term.', sentiment: 'strength', sensitive: false, by: 'user-teacher' }),
  ]);

  // ── Cases across postures ───────────────────────────────────────────────────
  const cases = [
    base('dev-1', {
      studentId: 'stu-5a-4', studentName: 'Ananya Iyer', grade: '5', section: 'A',
      dimension: 'academic', concern: 'Slipping in science this term', evidence: [{ kind: 'observation', detail: 'Two missed worksheets' }],
      linkedFlagId: null, state: CaseState.PLAN_PROPOSED,
      plan: { type: 'extra_class', owner: 'teacher', steps: 'Twice-weekly remedial class', reviewDate: dAhead(10), proposedBy: 'user-teacher' },
      approvedBy: null, approvedAt: null, rejectionReason: null, reviews: [], recognition: null, notes: [], openedBy: 'user-teacher', closedAt: null, closeReason: null,
    }),
    base('dev-2', {
      studentId: 'stu-5a-7', studentName: 'Kabir Nair', grade: '5', section: 'A',
      dimension: 'attendance', concern: 'Repeated recent absences', evidence: [{ kind: 'attendance', detail: '3 consecutive absences' }],
      linkedFlagId: null, state: CaseState.ACTIVE,
      plan: { type: 'parent_discussion', owner: 'teacher', steps: 'Call the family; agree a plan', reviewDate: dAgo(2), proposedBy: 'user-teacher' },
      approvedBy: 'user-principal', approvedAt: iso(9), rejectionReason: null, reviews: [], recognition: null, notes: [{ at: iso(5), note: 'Spoke to parent; agreed morning drop-off change.', by: 'user-teacher' }], openedBy: 'user-teacher', closedAt: null, closeReason: null,
    }),
    base('dev-3', {
      studentId: 'stu-5a-5', studentName: 'Vivaan Reddy', grade: '5', section: 'A',
      dimension: 'academic', concern: 'Struggling with reading comprehension', evidence: [{ kind: 'observation', detail: 'Below-level comprehension' }],
      linkedFlagId: null, state: CaseState.REVIEW,
      plan: { type: 'peer_mentoring', owner: 'teacher', steps: 'Paired reading with a mentor', reviewDate: dAgo(1), proposedBy: 'user-teacher' },
      approvedBy: 'user-principal', approvedAt: iso(20), rejectionReason: null,
      reviews: [{ at: iso(1), outcome: 'improved', note: 'Comprehension noticeably better; enjoying paired reading.', by: 'user-teacher' }],
      recognition: null, notes: [], openedBy: 'user-teacher', closedAt: null, closeReason: null,
    }),
    base('dev-4', {
      studentId: 'stu-5a-2', studentName: 'Diya Menon', grade: '5', section: 'A',
      dimension: 'participation', concern: 'Was withdrawn in class', evidence: [],
      linkedFlagId: null, state: CaseState.IMPROVED,
      plan: { type: 'teacher_observation', owner: 'teacher', steps: 'Gentle encouragement, small group work', reviewDate: dAgo(6), proposedBy: 'user-teacher' },
      approvedBy: 'user-principal', approvedAt: iso(25), rejectionReason: null,
      reviews: [{ at: iso(6), outcome: 'improved', note: 'Volunteering answers now.', by: 'user-teacher' }],
      recognition: { note: 'Diya has grown so much in confidence — lovely to see.', at: iso(5), by: 'user-teacher' },
      notes: [], openedBy: 'user-teacher', closedAt: null, closeReason: null,
    }),
  ];
  store.seed('development_cases', cases);

  store.seed('workflow_runs', cases.map((c) => base(`dev-run-${c.id}`, {
    definitionId: 'student-development', version: 1, state: c.state,
    runStatus: c.state === CaseState.CLOSED ? 'completed' : 'running',
    subjectId: c.id, data: {}, history: [{ at: NOW, command: 'SEED', from: 'NONE', to: c.state, actorId: null }],
  })));

  // ── Growth timelines (the story) ────────────────────────────────────────────
  store.seed('development_timelines', [
    base('tl-vivaan', { studentId: 'stu-5a-5', studentName: 'Vivaan Reddy', entries: [
      { at: iso(21), event: 'Support started', kind: 'concern', summary: 'An academic concern was noted: reading comprehension.', actorId: 'user-teacher' },
      { at: iso(20), event: 'Plan approved', kind: 'action', summary: 'Peer-mentoring plan approved and underway.', actorId: 'user-principal' },
      { at: iso(1), event: 'Reviewed', kind: 'progress', summary: 'Reviewed — improved: enjoying paired reading.', actorId: 'user-teacher' },
    ] }),
    base('tl-diya', { studentId: 'stu-5a-2', studentName: 'Diya Menon', entries: [
      { at: iso(25), event: 'Support started', kind: 'concern', summary: 'A participation concern was noted.', actorId: 'user-teacher' },
      { at: iso(6), event: 'Reviewed', kind: 'progress', summary: 'Reviewed — improved: volunteering answers.', actorId: 'user-teacher' },
      { at: iso(5), event: 'Recognised', kind: 'recognition', summary: 'Diya has grown so much in confidence — lovely to see.', actorId: 'user-teacher' },
    ] }),
  ]);
}

module.exports = { seedDevelopment };
