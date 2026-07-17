# `attendance/` module — placeholder

Follows the `admission/` reference pattern (Controller → Service → Repository +
DTOs + routes + seed). To be implemented in Phase 3.

Responsibilities: mark/submit daily attendance, expose per-class + per-student
views, and emit `AttendanceSubmitted` events (which the future decision-engine
turns into at-risk recommendations, and the workflow-engine turns into guardian
follow-ups). Every record is scoped by schoolId / campusId / academicYearId.
