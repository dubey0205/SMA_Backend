# `queues/` — placeholder (architecture only, no implementation)

The seam for asynchronous, at-least-once processing. **No broker is wired in
Phase 0** — the in-memory `EventBus` stands in for it synchronously.

## Intended future shape
```
queues/
  QueueClient.js        // adapter over BullMQ / SQS / Rabbit (chosen later)
  workers/
    notification.worker.js   // consumes NotificationCreated → Push/SMS/Email/WhatsApp
    workflow.worker.js       // consumes events → advances workflow-engine
    analytics.worker.js
```

## Why it exists now
Publishers (`EventBus.publish`) and the `NotificationService` are already written
against an async-friendly contract. When a real queue is introduced, only the
`EventBus`/`QueueClient` wiring changes — **no module, service, or controller is
touched**. This is what lets the platform scale to thousands of concurrent users
without an architectural redesign.

See `ARCHITECTURE.md` → "Event Architecture" and `DECISIONS.md` (D-005).
