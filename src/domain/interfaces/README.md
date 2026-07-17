# `domain/interfaces/` — domain contracts

Storage- and framework-agnostic business interfaces and value objects that the
domain speaks in (e.g. `IClock`, `IIdGenerator`, policy/specification objects,
value objects like `AcademicYear`, `Money`, `TenantScope`).

Kept separate from `repositories/interfaces/` (which are persistence contracts).
Domain interfaces describe *business concepts*; repository interfaces describe
*data access*. Services depend on both, implementations satisfy them, and the
composition root wires them together.

Phase 0 reserves this folder; concrete value objects are introduced alongside
the modules that need them (Phase 3+).
