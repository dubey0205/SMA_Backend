# `modules/` — business workflow modules (future)

This is the reserved home for **business** capability modules (admission,
attendance, finance, communication, student-support, and so on). **None are
implemented in this phase** — they belong to future workflow phases and must not
be built until the founder approves each one.

When a module is added, it follows the exact clean layering the platform
enforces (identical to the identity foundation under `src/identity/`):

```
Controller → Service → Repository Interface ← Mock Repository (now)
                                            ← Prisma Repository (future)
```

Rules (non-negotiable):
- Business logic lives in the **Service**, never in the Controller.
- The Controller only reads the request, calls the Service, and formats the
  standard `{ success, message, data, meta }` envelope.
- The Repository is reached only through its interface; the container chooses the
  implementation.
- Every request already carries a resolved School Context (schoolId, campusId,
  academicYearId, user, role, permissions) — modules consume it, never re-derive it.

Adding a module requires **zero architectural change** — that is the platform's
core promise.
