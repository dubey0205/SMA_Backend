'use strict';

const BaseController = require('../../shared/http/BaseController');
const dtos = require('./dto/AdmissionDtos');

/**
 * AdmissionController — thin HTTP adapter for the admission workflow.
 *
 * It ONLY: validates input into a DTO, dispatches a workflow command, and
 * formats the standard envelope. It contains **no business logic and no
 * sequencing** — the workflow engine decides whether a command is legal, and the
 * services perform the work.
 */
class AdmissionController extends BaseController {
  /** @param {{ workflow: import('./services/AdmissionWorkflowService') }} deps */
  constructor({ workflow }) {
    super();
    this.workflow = workflow;
    for (const m of [
      'createEnquiry', 'submitApplication', 'scheduleAssessment', 'evaluateAssessment',
      'generateOffer', 'acceptOffer', 'receivePayment', 'completeAdmission', 'getTimeline', 'getStatus',
    ]) {
      this[m] = this.handler(this[m]);
    }
  }

  async createEnquiry(req, res) {
    const dto = dtos.parseCreateEnquiryDto(req.body);
    const { run, result } = await this.workflow.startEnquiry(req.context, dto);
    this.created(res, { ...result, state: run.state }, 'Enquiry created');
  }

  async submitApplication(req, res) {
    const dto = dtos.parseSubmitApplicationDto(req.body);
    const { run, result } = await this.workflow.send(req.context, req.params.admissionId, 'SUBMIT_APPLICATION', dto);
    this.ok(res, { ...result, state: run.state }, 'Application submitted');
  }

  async scheduleAssessment(req, res) {
    const dto = dtos.parseScheduleAssessmentDto(req.body);
    const { run } = await this.workflow.send(req.context, req.params.admissionId, 'SCHEDULE_ASSESSMENT', dto);
    this.ok(res, { state: run.state }, 'Assessment scheduled');
  }

  async evaluateAssessment(req, res) {
    const dto = dtos.parseEvaluateAssessmentDto(req.body);
    const { run } = await this.workflow.send(req.context, req.params.admissionId, 'EVALUATE_ASSESSMENT', dto);
    this.ok(res, { state: run.state }, 'Assessment evaluated');
  }

  async generateOffer(req, res) {
    const { run, result } = await this.workflow.send(req.context, req.params.admissionId, 'GENERATE_OFFER', {});
    this.created(res, { ...result, state: run.state }, 'Offer generated');
  }

  async acceptOffer(req, res) {
    const dto = dtos.parseAcceptOfferDto(req.body);
    const { run, result } = await this.workflow.send(req.context, req.params.admissionId, 'ACCEPT_OFFER', dto);
    this.ok(res, { ...result, state: run.state }, 'Offer accepted and seat reserved');
  }

  async receivePayment(req, res) {
    const dto = dtos.parseReceivePaymentDto(req.body);
    const { run } = await this.workflow.send(req.context, req.params.admissionId, 'RECEIVE_PAYMENT', dto);
    this.ok(res, { state: run.state }, 'Payment received');
  }

  async completeAdmission(req, res) {
    const { run, result } = await this.workflow.send(req.context, req.params.admissionId, 'COMPLETE_ADMISSION', {});
    this.ok(res, { ...result, state: run.state }, 'Admission completed');
  }

  async getTimeline(req, res) {
    const timeline = await this.workflow.timeline(req.context, req.params.admissionId);
    this.ok(res, timeline, 'Admission timeline');
  }

  async getStatus(req, res) {
    this.ok(res, await this.workflow.status(req.context, req.params.admissionId), 'Admission status');
  }
}

module.exports = AdmissionController;
