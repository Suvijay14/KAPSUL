/**
 * Relative date labels for Subjects — carries isToday / isOverdue flags
 * so styling never string-compares localised labels.
 */

function toNoonDate(isoOrYmd) {
  if (!isoOrYmd) return null;
  const d = new Date(`${String(isoOrYmd).slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function todayNoon() {
  const t = new Date();
  t.setHours(12, 0, 0, 0);
  return t;
}

function dayDiff(target) {
  const d = toNoonDate(target);
  if (!d) return null;
  return Math.round((d - todayNoon()) / 86400000);
}

/**
 * Upcoming review label from a scheduled_for timestamp.
 * @returns {{ label: string, isToday: boolean, isOverdue: boolean, isTomorrow: boolean }|null}
 */
export function formatUpcomingReview(scheduledFor, fr) {
  if (!scheduledFor) return null;
  const diff = dayDiff(scheduledFor);
  if (diff == null) {
    return {
      label: String(scheduledFor).slice(0, 10),
      isToday: false,
      isOverdue: false,
      isTomorrow: false,
    };
  }
  if (diff < 0) {
    const n = Math.abs(diff);
    return {
      label: fr
        ? (n === 1 ? 'En retard (1 j)' : `En retard (${n} j)`)
        : (n === 1 ? 'Overdue (1d)' : `Overdue (${n}d)`),
      isToday: false,
      isOverdue: true,
      isTomorrow: false,
    };
  }
  if (diff === 0) {
    return {
      label: fr ? "Aujourd'hui" : 'Today',
      isToday: true,
      isOverdue: false,
      isTomorrow: false,
    };
  }
  if (diff === 1) {
    return {
      label: fr ? 'Demain' : 'Tomorrow',
      isToday: false,
      isOverdue: false,
      isTomorrow: true,
    };
  }
  return {
    label: fr ? `Dans ${diff}j` : `In ${diff} days`,
    isToday: false,
    isOverdue: false,
    isTomorrow: false,
  };
}

/**
 * Last-seen label for a concept (past-facing).
 * @returns {{ label: string, never: boolean }}
 */
export function formatLastSeen(iso, fr) {
  if (!iso) return { label: '—', never: true };
  const diff = dayDiff(iso);
  if (diff == null) return { label: '—', never: true };
  const ago = -diff;
  if (ago <= 0) return { label: fr ? 'Auj.' : 'Today', never: false };
  if (ago === 1) return { label: fr ? 'Hier' : 'Yest.', never: false };
  return { label: `J-${ago}`, never: false };
}

/** Compact calendar day for revision rows. */
export function formatRevisionDate(scheduledFor, fr) {
  const info = formatUpcomingReview(scheduledFor, fr);
  if (!info) return '—';
  if (info.isToday || info.isTomorrow || info.isOverdue) return info.label;
  try {
    const d = toNoonDate(scheduledFor);
    return d.toLocaleDateString(fr ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'short' });
  } catch {
    return info.label;
  }
}
