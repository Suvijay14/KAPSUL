/**
 * Deterministic subject colour palette — hash course_id into fixed tuples
 * so the same course keeps the same colour across sessions/screens.
 * Source palette matches design-reference SubjectsView SV_SUBJ (4) + extras.
 */

export const SUBJECT_PALETTE = [
  { color: '#7C3AED', bg: '#F5F3FF', bd: '#DDD6FE', light: '#EDE9FE' }, // violet
  { color: '#2563EB', bg: '#EFF6FF', bd: '#BFDBFE', light: '#DBEAFE' }, // blue
  { color: '#0891B2', bg: '#ECFEFF', bd: '#A5F3FC', light: '#CFFAFE' }, // cyan
  { color: '#D97706', bg: '#FFFBEB', bd: '#FDE68A', light: '#FEF3C7' }, // amber
  { color: '#059669', bg: '#ECFDF5', bd: '#A7F3D0', light: '#D1FAE5' }, // emerald
  { color: '#DB2777', bg: '#FDF2F8', bd: '#FBCFE8', light: '#FCE7F3' }, // pink
  { color: '#4F46E5', bg: '#EEF2FF', bd: '#C7D2FE', light: '#E0E7FF' }, // indigo
  { color: '#EA580C', bg: '#FFF7ED', bd: '#FED7AA', light: '#FFEDD5' }, // orange
];

function hashCourseId(id) {
  const s = String(id || '');
  let h = 0;
  for (let i = 0; i < s.length; i += 1) {
    h = ((h << 5) - h) + s.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

export function assignSubjectPalette(courseId) {
  const idx = hashCourseId(courseId) % SUBJECT_PALETTE.length;
  return SUBJECT_PALETTE[idx];
}
