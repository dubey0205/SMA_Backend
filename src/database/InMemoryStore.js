'use strict';

/**
 * InMemoryStore — the process-lifetime data store that lets the backend boot
 * and serve mock data with NO database (the Phase 0 mandate).
 *
 * It holds one Map per collection. Seed files under each module populate it.
 * The mock repositories read/write through it. When Prisma lands, the mock
 * repositories are replaced and this store is retired — nothing else changes,
 * because callers only ever saw the IRepository interface.
 */
class InMemoryStore {
  constructor() {
    /** @type {Map<string, Map<string, object>>} */
    this.collections = new Map();
  }

  /** Get (creating if needed) the Map backing a named collection. */
  collection(name) {
    if (!this.collections.has(name)) this.collections.set(name, new Map());
    return this.collections.get(name);
  }

  /** Bulk-seed a collection (used by module seed files). */
  seed(name, rows = []) {
    const col = this.collection(name);
    for (const row of rows) col.set(row.id, row);
    return this;
  }

  reset() {
    this.collections.clear();
  }
}

/** Single shared instance — the composition root injects it into mock repos. */
const store = new InMemoryStore();

module.exports = { InMemoryStore, store };
