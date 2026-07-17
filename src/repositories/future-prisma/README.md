# `repositories/future-prisma/` — placeholder (not implemented)

This folder is the future home of Prisma-backed repository implementations.

Each will implement the **same** interface as its mock counterpart
(`repositories/interfaces/IRepository.js`), so switching from mock → Prisma is a
one-line change in the composition root (`src/container.js`) — **no service,
controller, or frontend code changes**.

Planned shape (once `prisma/schema.prisma` is finalized and a database is
provisioned):

```
future-prisma/
  PrismaClient.js            // singleton wrapper around @prisma/client
  BasePrismaRepository.js    // tenant-scoped base (mirrors BaseMockRepository)
  StudentPrismaRepository.js
  AttendancePrismaRepository.js
  ...
```

Tenant isolation will be enforced two ways:
1. Every query filtered by `ctx.schoolId` (+ campus / academic year), exactly as
   the mock base does today.
2. Postgres **Row-Level Security** policies keyed on `school_id` as defence in
   depth.

> Do NOT add a real Prisma dependency or DB connection here during Phase 0.
> See `DECISIONS.md` (D-001) and `ARCHITECTURE.md` → "Future Database Plan".
