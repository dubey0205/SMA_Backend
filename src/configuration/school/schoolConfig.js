'use strict';

/**
 * School (tenant) configuration — per-schoolId settings owned by each school's
 * admin. In production this is a JSONB column on the School row (dynamic fields
 * / branding / academic calendar / report + notification templates).
 *
 * Phase 0 exposes a resolver returning safe defaults so services can already
 * depend on "give me this tenant's config" without any storage.
 *
 * @param {string} schoolId
 */
function getSchoolConfig(schoolId) {
  return {
    schoolId,
    branding: { displayName: 'Demo School', primaryColor: null },
    academic: {
      currentAcademicYearId: null, // resolved from academic-year records later
      terms: [],
    },
    // These become JSONB-backed, admin-editable structures (see ARCHITECTURE.md
    // → Configurable Data). NOT implemented — shape reserved only.
    dynamicForms: {},
    reportTemplates: {},
    notificationTemplates: {},
    workflowSettings: {},
  };
}

module.exports = { getSchoolConfig };
