'use strict';

const IRepository = require('../interfaces/IRepository');
const AppError = require('../../shared/http/AppError');
const { newBaseEntity, touch } = require('../../domain/entities/BaseEntity');
const { newId, nowIso } = require('../../shared/utils/id');

/**
 * BaseMockRepository — reusable in-memory implementation of {@link IRepository}.
 *
 * Concrete module repositories extend this and set a `collectionName`. All the
 * tenant-scoping, audit-stamping and pagination live here exactly once, so
 * module repositories stay tiny.
 *
 * Tenant safety: every query is filtered by `ctx.schoolId` (and campusId /
 * academicYearId when the context carries them). A row from another tenant is
 * never returned, mirroring the row-level isolation Postgres will enforce.
 *
 * @template T
 * @extends {IRepository<T>}
 */
class BaseMockRepository extends IRepository {
  /**
   * @param {import('../../database/InMemoryStore').InMemoryStore} store
   * @param {string} collectionName
   */
  constructor(store, collectionName) {
    super();
    this.store = store;
    this.collectionName = collectionName;
  }

  /** @protected */
  _col() {
    return this.store.collection(this.collectionName);
  }

  /** @protected Rows visible to this context (tenant + scope filtered). */
  _scoped(ctx) {
    if (!ctx || !ctx.schoolId) throw AppError.missingTenant();
    const rows = [];
    for (const row of this._col().values()) {
      if (row.schoolId !== ctx.schoolId) continue;
      if (ctx.campusId && row.campusId && row.campusId !== ctx.campusId) continue;
      if (ctx.academicYearId && row.academicYearId && row.academicYearId !== ctx.academicYearId) continue;
      rows.push(row);
    }
    return rows;
  }

  async list(ctx, query = {}) {
    let rows = this._scoped(ctx);

    // Optional generic filters that most collections share.
    if (query.status) rows = rows.filter((r) => r.status === query.status);
    if (query.search && query.searchFields) {
      const q = String(query.search).toLowerCase();
      rows = rows.filter((r) =>
        query.searchFields.some((f) => String(r[f] ?? '').toLowerCase().includes(q)),
      );
    }

    const total = rows.length;
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.max(1, parseInt(query.limit, 10) || 20);
    const start = (page - 1) * limit;
    return { items: rows.slice(start, start + limit), total, page, limit };
  }

  async findById(ctx, id) {
    const row = this._col().get(id);
    if (!row || row.schoolId !== ctx.schoolId) return null;
    return row;
  }

  async create(ctx, data) {
    const base = newBaseEntity(ctx, { id: newId(), now: nowIso() });
    const row = { ...base, ...data, ...base }; // base wins on the audit/tenant keys
    this._col().set(row.id, row);
    return row;
  }

  async update(ctx, id, patch) {
    const existing = await this.findById(ctx, id);
    if (!existing) return null;
    const row = { ...existing, ...patch, ...touch(ctx, { now: nowIso() }), id: existing.id, schoolId: existing.schoolId };
    this._col().set(row.id, row);
    return row;
  }

  async archive(ctx, id) {
    const updated = await this.update(ctx, id, { status: 'archived' });
    return !!updated;
  }
}

module.exports = BaseMockRepository;
