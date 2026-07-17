'use strict';

const { EVENTS } = require('../events/definitions');

/**
 * student-admission — PLACEHOLDER declarative workflow definition.
 *
 * This is DATA, not executable logic. The future `workflow-engine/` will read
 * definitions like this and orchestrate the steps, recording its run id as
 * `createdByWorkflow` on every row it touches.
 *
 * It deliberately spans modules (admission → finance → communication), which is
 * exactly why workflows live at the top level rather than inside one module.
 */
const studentAdmissionWorkflow = Object.freeze({
  id: 'student-admission',
  version: 1,
  description: 'Admit a student, place them in a class, raise first-term fees, and welcome guardians.',
  trigger: { type: 'command', name: 'AdmitStudent' },
  steps: [
    { id: 'create-student', module: 'admission', action: 'admitStudent' },
    { id: 'assign-class', module: 'teacher', action: 'assignToClass', dependsOn: ['create-student'] },
    { id: 'raise-first-fee', module: 'finance', action: 'raiseTermFee', dependsOn: ['create-student'] },
    {
      id: 'welcome-guardians',
      module: 'communication',
      action: 'notifyGuardians',
      waitFor: EVENTS.STUDENT_ADMITTED,
      dependsOn: ['create-student'],
    },
  ],
  // compensations: reserved for the engine (e.g. void fee if class assignment fails).
  compensations: [],
});

module.exports = { studentAdmissionWorkflow };
