# `modules/` — feature-first backend modules

Each module owns one business capability end-to-end and follows the SAME clean
layering. **`admission/` is the fully-wired reference implementation** — copy its
shape.

```
<module>/
  <Module>Controller.js   // thin HTTP adapter: context in, envelope out. No logic.
  <Module>Service.js      // business logic. Depends on interfaces only (DI).
  <Module>Repository.js   // mock impl extending BaseMockRepository (tenant-scoped).
  <module>.routes.js      // express Router factory (receives wired controller).
  <module>.seed.js        // demo data for the in-memory store.
  dto/                    // validated request/response shapes.
```

Strict dependency direction (never violated):

```
Controller → Service → IRepository ← MockRepository (now) / PrismaRepository (future)
                    ↘ EventBus / NotificationService / AuditService
```

- A controller MUST NOT touch the store or business rules.
- A service MUST NOT touch Express or a concrete DB.
- Cross-module processes do NOT live here — they live in top-level `workflows/`.

## Modules
| Module | Status | Purpose |
|---|---|---|
| `admission/` | **wired** | student admission + roster (reference impl) |
| `attendance/` | placeholder | mark/submit attendance, at-risk flags |
| `finance/` | placeholder | fees, invoices, payments, receipts |
| `communication/` | placeholder | announcements, guardian messaging |
| `student-support/` | placeholder | counselling, certificates, welfare |
| `teacher/` | placeholder | class assignment, teacher workspace data |
| `principal/` | placeholder | oversight dashboards, approvals |

Each placeholder module will be filled in during Phase 3 (module-by-module
rollout), one at a time, keeping the build green.
