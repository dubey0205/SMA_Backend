'use strict';

const BaseController = require('../../shared/http/BaseController');
const dtos = require('./dto/FeeDtos');

/**
 * FeeController — thin HTTP adapter for the Fee Relationship workflow. Validates
 * a DTO, dispatches one relationship command through the facade, formats the
 * envelope. No business logic; no sequencing.
 */
class FeeController extends BaseController {
  constructor({ workflow }) {
    super();
    this.workflow = workflow;
    for (const m of [
      'worklist', 'guardianView', 'getRelationship', 'raise', 'remind', 'followUp',
      'propose', 'escalate', 'approve', 'decline', 'payment',
    ]) {
      this[m] = this.handler(this[m]);
    }
  }

  async worklist(req, res) {
    this.ok(res, await this.workflow.worklist(req.context), 'Fee relationships');
  }

  async guardianView(req, res) {
    this.ok(res, await this.workflow.guardianView(req.context), 'Your fee relationships');
  }

  async getRelationship(req, res) {
    this.ok(res, await this.workflow.status(req.context, req.params.id), 'Fee relationship');
  }

  async raise(req, res) {
    const dto = dtos.parseRaiseFeesDto(req.body);
    this.created(res, await this.workflow.raise(req.context, dto), 'Fees raised');
  }

  async remind(req, res) {
    this.ok(res, await this.workflow.send(req.context, req.params.id, 'SEND_REMINDER'), 'Reminder sent');
  }

  async followUp(req, res) {
    this.ok(res, await this.workflow.send(req.context, req.params.id, 'START_FOLLOW_UP'), 'Follow-up started');
  }

  async propose(req, res) {
    const dto = dtos.parseProposeConcessionDto(req.body);
    this.ok(res, await this.workflow.send(req.context, req.params.id, 'PROPOSE_CONCESSION', dto), 'Concession proposed for approval');
  }

  async escalate(req, res) {
    const dto = dtos.parseEscalateDto(req.body);
    this.ok(res, await this.workflow.send(req.context, req.params.id, 'ESCALATE', dto), 'Escalated to the Principal');
  }

  async approve(req, res) {
    const dto = dtos.parseApproveDto(req.body);
    this.ok(res, await this.workflow.approveConcession(req.context, req.params.id, dto), 'Concession approved');
  }

  async decline(req, res) {
    this.ok(res, await this.workflow.send(req.context, req.params.id, 'DECLINE_CONCESSION'), 'Concession declined');
  }

  async payment(req, res) {
    const dto = dtos.parsePaymentDto(req.body);
    this.ok(res, await this.workflow.recordPayment(req.context, req.params.id, dto), 'Payment recorded');
  }
}

module.exports = FeeController;
