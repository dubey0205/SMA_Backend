# `workflows/` — cross-module business workflows (top-level layer)

This is the heart of the "workflow-first" architecture. A **workflow** is a
declarative, multi-step business process that spans several modules — the kind
of routine operational work the product exists to automate.

Workflows live at the top level (not inside any single module) precisely because
they **coordinate across modules** (admission → finance → communication, etc.).
They are executed by the future `workflow-engine/`; here we only *define* them.

## Definition shape (declarative, engine-agnostic)
Each workflow exports a definition: an id, the triggering event(s), ordered
steps (each a module service call, a wait-for-event, or a decision), and
compensations. See `student-admission.workflow.js` for the placeholder example.

## Example workflows (to be built)
- **student-admission** — create student → assign class → raise first-term fee →
  notify guardians. (placeholder present)
- **fee-collection** — issue invoice → remind → reconcile payment → receipt.
- **attendance-follow-up** — daily attendance → flag at-risk → guardian nudge.

## Phase 0 status
Definitions are placeholders only; no engine runs them yet. Every row a workflow
will eventually touch already supports `createdByWorkflow` / `updatedByWorkflow`,
so provenance works the moment the engine is switched on.
