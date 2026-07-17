'use strict';

const BaseMockRepository = require('../../repositories/mock/BaseMockRepository');

/**
 * SchoolRepository (mock). The School is the tenant root; each School row carries
 * its own id as its schoolId so tenant scoping applies uniformly. Implements the
 * IRepository contract via BaseMockRepository; a Prisma implementation will
 * replace it with no change to SchoolService.
 * @extends {BaseMockRepository<import('../entities').SchoolEntity>}
 */
class SchoolRepository extends BaseMockRepository {
  constructor(store) {
    super(store, 'schools');
  }
}

module.exports = SchoolRepository;
