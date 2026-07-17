# Vidya Hive — Platform Backend

The reusable **platform** on which every Vidya Hive workflow will run. This is
**not** a traditional School ERP backend: it provides the foundation (identity,
tenancy, context, events, audit, engines) so business workflows can be added
later with **zero architectural change**.

> Business meaning is defined in [`../docs/`](../docs/) (the single source of
> truth). Architecture decisions are in [`../ARCHITECTURE.md`](../ARCHITECTURE.md)
> and [`../DECISIONS.md`](../DECISIONS.md).

## Status

- **Mock-first.** Runs entirely on in-memory repositories — **no database
  required**. PostgreSQL + Prisma arrive in a later phase behind the same
  repository interfaces.
- **Identity foundation only.** School, Campus, Academic Year, Role, Permission,
  User, Guardian, plus authentication + authorization skeletons.
- **No business workflows yet** (admission, attendance, fees, etc. are future
  phases and intentionally not implemented).

## Run

```bash
npm install
cp env.example .env      # optional; all values have safe defaults
npm run dev              # or: npm start   → http://localhost:5000/health
```

## Every request resolves a School Context

The global pipeline is:

```
requestLogger → authenticate (optional) → School Context resolver → routes
```

After the resolver, `req.context` carries **schoolId, campusId, academicYearId,
authenticatedUser, role, permissions** — available everywhere.

## API (v1)

All routes are versioned under `/api/v1`. The demo tenant is seeded; sign in as
any seeded user (password: `password`). Send the tenant on login via the
`x-school-id: school-demo-0001` header.

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | public liveness + mode |
| POST | `/api/v1/auth/login` | `{ email, password }` → session token |
| GET | `/api/v1/auth/me` | resolved identity (requires token) |
| POST | `/api/v1/auth/logout` | end session |
| GET | `/api/v1/identity/context` | the resolved School Context |
| GET | `/api/v1/identity/school` | current School |
| GET | `/api/v1/identity/campuses` | Campuses |
| GET | `/api/v1/identity/academic-years` | Academic Years |
| GET | `/api/v1/identity/roles` | Roles (needs `view_staff`) |
| GET | `/api/v1/identity/permissions` | Permission catalogue (needs `view_staff`) |
| GET | `/api/v1/identity/users` | Users (needs `manage_users`) |
| GET | `/api/v1/identity/guardians` | Guardians (needs `view_students`) |

Every response uses the standard envelope: `{ success, message, data, meta }`.

## Architecture (clean layering, enforced)

```
Controller → Service → Repository Interface ← Mock Repository (now)
                                            ← Prisma Repository (future)
```

- Controllers hold **no** business logic — request in, service call, envelope out.
- Services depend only on injected collaborators (interfaces), never on transport
  or storage.
- The composition root (`src/container.js`) is the only place that wires
  implementations.

## Layout

See [`../ARCHITECTURE.md`](../ARCHITECTURE.md) for the full platform folder
structure and the reused/deleted-files reports produced during the platform
build.

## Tests

```bash
npm test
```
