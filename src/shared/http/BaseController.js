'use strict';

const { ok, paginated } = require('./ApiResponse');

/**
 * BaseController — shared HTTP adapter behaviour.
 *
 * Controllers extend this to stay thin: it provides response helpers (all using
 * the standard envelope) and `handler()`, which wraps an async controller
 * method so thrown errors flow to the global error middleware. Controllers must
 * hold NO business logic — they read the request, call a service, and format the
 * reply (see Quality rule: Controller → Service → Repository).
 */
class BaseController {
  /**
   * Wrap an async (req,res) method into an Express handler with error routing.
   * @param {(req: any, res: any) => Promise<void>} fn
   */
  handler(fn) {
    return (req, res, next) => Promise.resolve(fn.call(this, req, res)).catch(next);
  }

  /** 200 with the standard envelope. */
  ok(res, data, message) {
    res.status(200).json(ok(data, { message }));
  }

  /** 201 with the standard envelope. */
  created(res, data, message) {
    res.status(201).json(ok(data, { message: message || 'Created' }));
  }

  /** 200 paginated envelope. `page` = { items, total, page, limit }. */
  paginated(res, page, message) {
    this._p = paginated(page.items, { page: page.page, limit: page.limit, total: page.total, message });
    res.status(200).json(this._p);
  }
}

module.exports = BaseController;
