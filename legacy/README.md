# `legacy/` — original MongoDB/Mongoose backend (reference only)

This is the **pre-transformation** Express + Mongoose backend, moved here intact.
It still runs (`npm run start:legacy`) and requires a live MongoDB (`MONGODB_URI`).

## Why it's kept
- Reference for endpoint behaviour and business rules while the new mock-first
  modules under `src/` are built out (Phase 3).
- Nothing depends on it; the new default entrypoint is `src/server.js`.

## Why it's not the target
Per `DECISIONS.md` (D-001) the platform is moving to **PostgreSQL + Prisma**, not
MongoDB. The new architecture uses the repository pattern so the future
`PrismaRepository` (see `src/repositories/future-prisma/`) supersedes these
Mongoose models. This folder will be deleted once every module it covers has a
mock-first replacement.

## Notable differences from the target model
- 4 roles (admin/staff/parent/student) vs the canonical **7** roles.
- Nested `roleData.{staff,parent,student}` vs flat, tenant-stamped entities.
- Controllers (in `routes/`) hit Mongoose models directly — the anti-pattern the
  new `src/` layering removes.
