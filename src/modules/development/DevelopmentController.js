'use strict';

const BaseController = require('../../shared/http/BaseController');
const dtos = require('./dto/DevelopmentDtos');

/**
 * DevelopmentController — thin HTTP adapter for the Student Development workflow.
 * Validates a DTO, dispatches one case command through the facade, formats the
 * envelope. No business logic; the workflow engine decides what is legal.
 */
class DevelopmentController extends BaseController {
  constructor({ workflow }) {
    super();
    this.workflow = workflow;
    for (const m of [
      'worklist', 'getCase', 'studentProfile', 'openCase', 'proposePlan', 'approvePlan',
      'rejectPlan', 'addNote', 'recordReview', 'recognise', 'extendReview', 'escalate',
      'closeCase', 'recordObservation',
    ]) {
      this[m] = this.handler(this[m]);
    }
  }

  async worklist(req, res) {
    this.ok(res, await this.workflow.worklist(req.context), 'Student development worklist');
  }

  async getCase(req, res) {
    this.ok(res, await this.workflow.caseView(req.context, req.params.id), 'Support case');
  }

  async studentProfile(req, res) {
    this.ok(res, await this.workflow.studentProfile(req.context, req.params.studentId), 'Student growth profile');
  }

  async openCase(req, res) {
    const dto = dtos.parseOpenCaseDto(req.body);
    this.created(res, await this.workflow.openCase(req.context, dto), 'Support started');
  }

  async proposePlan(req, res) {
    const dto = dtos.parseProposePlanDto(req.body);
    this.ok(res, await this.workflow.send(req.context, req.params.id, 'PROPOSE_PLAN', dto), 'Plan proposed for approval');
  }

  async approvePlan(req, res) {
    this.ok(res, await this.workflow.send(req.context, req.params.id, 'APPROVE_PLAN', {}), 'Plan approved');
  }

  async rejectPlan(req, res) {
    const dto = dtos.parseReasonDto(req.body);
    this.ok(res, await this.workflow.send(req.context, req.params.id, 'REJECT_PLAN', dto), 'Plan sent back');
  }

  async addNote(req, res) {
    const dto = dtos.parseNoteDto(req.body);
    this.ok(res, await this.workflow.send(req.context, req.params.id, 'ADD_NOTE', dto), 'Note added');
  }

  async recordReview(req, res) {
    const dto = dtos.parseReviewDto(req.body);
    this.ok(res, await this.workflow.send(req.context, req.params.id, 'RECORD_REVIEW', dto), 'Review recorded');
  }

  async recognise(req, res) {
    const dto = dtos.parseNoteOptDto(req.body);
    this.ok(res, await this.workflow.send(req.context, req.params.id, 'RECOGNISE_IMPROVEMENT', dto), 'Growth recognised');
  }

  async extendReview(req, res) {
    const dto = dtos.parseExtendDto(req.body);
    this.ok(res, await this.workflow.send(req.context, req.params.id, 'EXTEND_REVIEW', dto), 'Review extended');
  }

  async escalate(req, res) {
    const dto = dtos.parseNoteOptDto(req.body);
    this.ok(res, await this.workflow.send(req.context, req.params.id, 'ESCALATE', dto), 'Escalated to the Principal');
  }

  async closeCase(req, res) {
    const dto = dtos.parseReasonDto(req.body);
    this.ok(res, await this.workflow.send(req.context, req.params.id, 'CLOSE_CASE', dto), 'Support closed');
  }

  async recordObservation(req, res) {
    const dto = dtos.parseObservationDto(req.body);
    this.created(res, await this.workflow.recordObservation(req.context, dto), 'Observation recorded');
  }
}

module.exports = DevelopmentController;
