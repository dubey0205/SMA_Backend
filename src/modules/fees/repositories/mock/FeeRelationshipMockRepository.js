'use strict';

const BaseMockRepository = require('../../../../repositories/mock/BaseMockRepository');

/**
 * FeeRelationshipMockRepository — persists Fee Relationships (one per Student per
 * term, billed to the Primary Guardian). Tenant-scoped; swappable for Prisma
 * with no service change.
 */
class FeeRelationshipMockRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'fee_relationships');
  }

  async listAll(ctx) {
    return this._scoped(ctx);
  }

  /** One relationship per Student per term (domain invariant). */
  async findByStudentTerm(ctx, studentId, term) {
    return this._scoped(ctx).find((r) => r.studentId === studentId && r.term === term) || null;
  }

  /** A Guardian's own relationships (the Parent-portal view). */
  async listByGuardian(ctx, guardianUserId) {
    return this._scoped(ctx).filter((r) => r.guardianUserId === guardianUserId);
  }
}

module.exports = FeeRelationshipMockRepository;
