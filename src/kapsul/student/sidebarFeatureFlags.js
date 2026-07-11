/**
 * Student sidebar visibility in REAL mode (demo OFF).
 * Demo mode always shows every item. Routes and screen components stay registered.
 *
 * Toggle an item to `true` when it has a live per-student data path ready for demos.
 */
export const STUDENT_SIDEBAR_FLAGS = {
  // Learning
  dashboard: true,
  chat: true,
  matieres: true,
  calendar: true,
  flashcards: false,
  mindmap: true,
  analytics: false,

  // Organiser
  todo: false,
  collab: false,

  // Creative studio
  word: false,
  ppt: false,
  excel: false,
};

export function isStudentNavVisible(itemId, { demoMode } = {}) {
  if (demoMode) return true;
  return STUDENT_SIDEBAR_FLAGS[itemId] !== false;
}

/** Route guard — same rules as sidebar visibility (P3). */
export function isStudentScreenAllowed(screenId, { demoMode } = {}) {
  if (demoMode) return true;
  if (STUDENT_SIDEBAR_FLAGS[screenId] === undefined) return true;
  return STUDENT_SIDEBAR_FLAGS[screenId] !== false;
}

/** Screens intentionally hidden in real mode until live data exists. */
export const STUDENT_HIDDEN_SCREENS = Object.entries(STUDENT_SIDEBAR_FLAGS)
  .filter(([, visible]) => visible === false)
  .map(([id]) => id);

/** Filter KAPSUL_NAV.student sections for real-mode Eric session. */
export function filterStudentNavSections(sections, { demoMode } = {}) {
  if (demoMode) return sections;
  return sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => isStudentNavVisible(item.id, { demoMode })),
    }))
    .filter((section) => section.items.length > 0);
}
