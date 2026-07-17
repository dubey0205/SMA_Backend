# `workflow-engine/` — placeholder (future orchestration)

Vidya Hive is a **workflow-first** operating system. This is the future home of
the engine that *orchestrates* multi-step, cross-module business processes
defined declaratively under `src/workflows/`.

Responsibilities (once implemented):
- Load workflow definitions (steps, guards, compensations) from `src/workflows/`.
- React to domain events (via `EventBus`/queues) and advance workflow instances.
- Persist workflow run state (each run has an id used as `createdByWorkflow` /
  `updatedByWorkflow` on the rows it touches — the audit trail already supports
  this today).
- Expose "what needs my attention today?" work-items per role.

Intended shape:
```
workflow-engine/
  WorkflowEngine.js        // runtime: instantiate + advance runs
  WorkflowRegistry.js      // discovers definitions in src/workflows/
  WorkflowRun.js           // run state machine
  steps/                   // reusable step primitives (task, wait-for-event, decision)
```

## Phase 0 status
Definitions live under `src/workflows/` as declarative placeholders. The engine
itself is **not** implemented yet — only the folder and contract are reserved so
modules can be written with workflow provenance from day one.

See `ARCHITECTURE.md` → "Workflow Layer" and `DECISIONS.md` (D-004).
