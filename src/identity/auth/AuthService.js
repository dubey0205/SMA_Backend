'use strict';

const BaseService = require('../../shared/service/BaseService');
const AppError = require('../../shared/http/AppError');
const { newId, nowIso } = require('../../shared/utils/id');
const { env } = require('../../config/env');

/**
 * AuthService — AUTHENTICATION SKELETON.
 *
 * Proves the login → session → identity flow end-to-end on mock data, without a
 * database and without production cryptography. It deliberately uses a single
 * demo password and an in-memory session store. When real authentication lands,
 * only this service changes (password hashing, real tokens) — call sites and the
 * School Context resolver are unaffected.
 *
 * It is intentionally NOT a full auth system: no refresh tokens, lockout, OTP,
 * or password reset. Those belong to a later phase.
 */
class AuthService extends BaseService {
  /**
   * @param {object} deps
   * @param {import('../services/UserService')} deps.userService
   * @param {import('../../shared/logging/logger').Logger} [deps.logger]
   */
  constructor({ userService, logger }) {
    super({ logger });
    this.userService = userService;
    /** token -> { userId, schoolId, expiresAt } */
    this._sessions = new Map();
  }

  /**
   * Authenticate a user within the request's tenant.
   * @param {import('../../shared/context/RequestContext').RequestContext} ctx
   * @param {{ email: string, password: string }} credentials
   * @returns {Promise<{ token: string, user: object }>}
   */
  async login(ctx, credentials) {
    this.ensure(ctx.schoolId, 'A school context is required to sign in', 400, 'MISSING_TENANT');

    const user = await this.userService.findByEmail(ctx, credentials.email);
    // Uniform failure to avoid leaking which part was wrong.
    if (!user || !user.isActive || credentials.password !== env.auth.demoPassword) {
      throw AppError.unauthorized('Invalid credentials');
    }

    const token = env.auth.tokenPrefix + newId();
    const expiresAt = Date.now() + env.auth.sessionTtlMinutes * 60 * 1000;
    this._sessions.set(token, { userId: user.id, schoolId: user.schoolId, expiresAt });

    await this.userService.markLogin(ctx, user.id, nowIso());
    this.logger?.info('auth.login', { userId: user.id, schoolId: user.schoolId });

    return { token, user: this._publicUser(user) };
  }

  /**
   * Resolve a session token to its identity, or null if missing/expired.
   * @param {string} token
   * @returns {{ userId: string, schoolId: string } | null}
   */
  verify(token) {
    const session = this._sessions.get(token);
    if (!session) return null;
    if (session.expiresAt < Date.now()) {
      this._sessions.delete(token);
      return null;
    }
    return { userId: session.userId, schoolId: session.schoolId };
  }

  /** End a session. */
  logout(token) {
    return this._sessions.delete(token);
  }

  /** Strip nothing sensitive from mock users, but keep the shape stable. */
  _publicUser(user) {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      schoolId: user.schoolId,
      campusId: user.campusId ?? null,
    };
  }
}

module.exports = AuthService;
