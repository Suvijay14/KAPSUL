/** Relative label for a scheduled review date (YYYY-MM-DD or ISO). */
export function formatNextReview(dateStr, fr) {
  if (!dateStr) return '—';
  try {
    const d = new Date(`${String(dateStr).slice(0, 10)}T12:00:00`);
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const diff = Math.round((d - today) / (24 * 60 * 60 * 1000));
    if (diff === 0) return fr ? "Aujourd'hui" : 'Today';
    if (diff === 1) return fr ? 'Demain' : 'Tomorrow';
    if (diff > 1 && diff <= 7) return fr ? `Dans ${diff}j` : `In ${diff}d`;
    return String(dateStr).slice(0, 10);
  } catch {
    return String(dateStr).slice(0, 10);
  }
}

/** Day bucket label for grouping scheduled reviews in lists. */
export function formatReviewDayLabel(scheduledFor, fr) {
  if (!scheduledFor) return fr ? 'Date inconnue' : 'Unknown date';
  try {
    const d = new Date(`${String(scheduledFor).slice(0, 10)}T12:00:00`);
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const diff = Math.round((d - today) / (24 * 60 * 60 * 1000));
    if (diff === 0) return fr ? "Aujourd'hui" : 'Today';
    if (diff === 1) return fr ? 'Demain' : 'Tomorrow';
    if (diff > 1 && diff <= 14) return fr ? `J+${diff}` : `D+${diff}`;
    return d.toLocaleDateString(fr ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'short' });
  } catch {
    return String(scheduledFor).slice(0, 10);
  }
}
