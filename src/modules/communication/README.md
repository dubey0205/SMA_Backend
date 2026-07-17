# `communication/` module — placeholder

Follows the `admission/` reference pattern. To be implemented in Phase 3.

Responsibilities: announcements + guardian/teacher messaging. NEVER sends via a
provider directly — it creates `NotificationCreated` events through
`NotificationService`; the future dispatcher fans out to Push/SMS/Email/WhatsApp.
