'use strict';

const BaseService = require('../../../shared/service/BaseService');
const AppError = require('../../../shared/http/AppError');
const { studentAdmissionWorkflow } = require('../workflow/student-admission.workflow');

/**
 * AdmissionWorkflowService — the module's entry point into the workflow engine.
 *
 * Controllers talk to this, never to the engine directly, so they stay free of
 * workflow identifiers and run bookkeeping. It resolves the run belonging to an
 * admission and dispatches the requested command; the engine enforces whether
 * that command is legal from the current state.
 */
class AdmissionWorkflowService extends BaseService {
  /**
   * @param {object} deps
   * @param {import('../../../workflow-engine/WorkflowEngine')} deps.engine
   * @param {import('../../../workflow-engine/WorkflowRunRepository')} deps.runRepository
   * @param {import('./AdmissionService')} deps.admissionService
   * @param {import('./TimelineService')} deps.timelineService
   */
  constructor({ engine, runRepository, admissionService, timelineService, logger }) {
    super({ logger });
    this.engine = engine;
    this.runRepository = runRepository;
    this.admissionService = admissionService;
    this.timelineService = timelineService;
    this.definitionId = studentAdmissionWorkflow.id;
  }

  /** Start a new admission journey (the enquiry). */
  async startEnquiry(ctx, payload) {
    return this.engine.dispatch(ctx, { definitionId: this.definitionId, command: 'CREATE_ENQUIRY', payload });
  }

  /** Advance an existing admission by dispatching a command. */
  async send(ctx, admissionId, command, payload = {}) {
    const run = await this.runRepository.findBySubject(ctx, admissionId);
    if (!run) throw AppError.notFound('Admission');
    return this.engine.dispatch(ctx, { definitionId: this.definitionId, runId: run.id, command, payload });
  }

  /** Current position in the journey, plus what may happen next. */
  async status(ctx, admissionId) {
    const admission = await this.admissionService.getById(ctx, admissionId);
    const run = await this.runRepository.findBySubject(ctx, admissionId);
    return {
      admissionId,
      state: run ? run.state : admission.admissionState,
      runStatus: run ? run.runStatus : null,
      allowedCommands: run ? this.engine.allowedCommands(this.definitionId, run.state) : [],
      assessmentRequired: admission.assessmentRequired,
      studentId: admission.studentId || null,
      admissionNumber: admission.admissionNumber || null,
    };
  }

  /** The Admission Timeline (FD-008). */
  async timeline(ctx, admissionId) {
    await this.admissionService.getById(ctx, admissionId); // tenant-scoped existence check
    return this.timelineService.getFor(ctx, admissionId);
  }
}

module.exports = AdmissionWorkflowService;
