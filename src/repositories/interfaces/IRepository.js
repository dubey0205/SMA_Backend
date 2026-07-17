'use strict';

/* eslint-disable no-unused-vars */

/**
 * IRepository — the storage-agnostic contract every repository implements.
 *
 * Services depend on THIS interface, never on a concrete implementation. Today
 * the concrete impl is an in-memory {@link module:repositories/mock} store;
 * tomorrow it will be a Prisma-backed one under repositories/future-prisma/.
 * Swapping is a one-line change in the composition root (see src/container.js).
 *
 * Every method takes a {@link RequestContext} `ctx` as its first argument and
 * MUST scope reads/writes to `ctx.schoolId` (+ campusId / academicYearId when
 * present). This is how multi-tenant isolation is enforced structurally.
 *
 * @template T
 * @typedef {import('../../shared/context/RequestContext').RequestContext} RequestContext
 */
class IRepository {
  /** @param {RequestContext} ctx @param {object} [query] @returns {Promise<{items: T[], total: number}>} */
  async list(ctx, query = {}) {
    throw new Error('IRepository.list not implemented');
  }

  /** @param {RequestContext} ctx @param {string} id @returns {Promise<T|null>} */
  async findById(ctx, id) {
    throw new Error('IRepository.findById not implemented');
  }

  /** @param {RequestContext} ctx @param {Partial<T>} data @returns {Promise<T>} */
  async create(ctx, data) {
    throw new Error('IRepository.create not implemented');
  }

  /** @param {RequestContext} ctx @param {string} id @param {Partial<T>} patch @returns {Promise<T|null>} */
  async update(ctx, id, patch) {
    throw new Error('IRepository.update not implemented');
  }

  /** Soft-delete (status → archived). Hard deletes are never exposed. */
  /** @param {RequestContext} ctx @param {string} id @returns {Promise<boolean>} */
  async archive(ctx, id) {
    throw new Error('IRepository.archive not implemented');
  }
}

module.exports = IRepository;
