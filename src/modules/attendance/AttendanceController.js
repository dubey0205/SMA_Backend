'use strict';

const BaseController = require('../../shared/http/BaseController');
const dtos = require('./dto/AttendanceDtos');

/**
 * AttendanceController — thin HTTP adapter for the Daily Attendance workflow.
 *
 * It validates input into a DTO, dispatches a workflow command through the
 * facade, and formats the standard envelope. No business logic and no
 * sequencing — the workflow engine decides what is legal.
 */
class AttendanceController extends BaseController {
  constructor({ workflow }) {
    super();
    this.workflow = workflow;
    for (const m of ['today', 'openSession', 'mark', 'submit', 'getSession']) {
      this[m] = this.handler(this[m]);
    }
  }

  async today(req, res) {
    this.ok(res, await this.workflow.today(req.context, { date: req.query.date }), "Today's attendance");
  }

  async openSession(req, res) {
    const dto = dtos.parseOpenSessionDto(req.body);
    this.ok(res, await this.workflow.openSession(req.context, dto), 'Attendance session ready');
  }

  async mark(req, res) {
    const dto = dtos.parseMarkDto(req.body);
    this.ok(res, await this.workflow.send(req.context, req.params.sessionId, 'MARK_ATTENDANCE', { marks: dto.marks }), 'Attendance recorded');
  }

  async submit(req, res) {
    this.ok(res, await this.workflow.send(req.context, req.params.sessionId, 'SUBMIT_SESSION', {}), 'Attendance submitted');
  }

  async getSession(req, res) {
    this.ok(res, await this.workflow.status(req.context, req.params.sessionId), 'Attendance session');
  }
}

module.exports = AttendanceController;
