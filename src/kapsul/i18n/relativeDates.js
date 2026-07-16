/**
 * i18n-aware relative date labels with boolean flags for styling.
 * Never compare translated strings — use isToday / isOverdue / isTomorrow / never.
 */
import { i18n } from './setup.js';
import { formatShortDate } from './formatters.js';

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

function dt(key, opts = {}) {
  return i18n.t(`dates:${key}`, opts);
}

/**
 * Upcoming review label from a scheduled_for timestamp.
 * @returns {{ label: string, isToday: boolean, isOverdue: boolean, isTomorrow: boolean, never: boolean }|null}
 */
export function formatUpcomingReview(scheduledFor, lang) {
  void lang;
  if (!scheduledFor) return null;
  const diff = dayDiff(scheduledFor);
  if (diff == null) {
    return {
      label: String(scheduledFor).slice(0, 10),
      isToday: false,
      isOverdue: false,
      isTomorrow: false,
      never: false,
    };
  }
  if (diff < 0) {
    const n = Math.abs(diff);
    return {
      label: n === 1 ? dt('overdueOne') : dt('overdueOther', { count: n }),
      isToday: false,
      isOverdue: true,
      isTomorrow: false,
      never: false,
    };
  }
  if (diff === 0) {
    return {
      label: dt('today'),
      isToday: true,
      isOverdue: false,
      isTomorrow: false,
      never: false,
    };
  }
  if (diff === 1) {
    return {
      label: dt('tomorrow'),
      isToday: false,
      isOverdue: false,
      isTomorrow: true,
      never: false,
    };
  }
  return {
    label: dt('inDays', { count: diff }),
    isToday: false,
    isOverdue: false,
    isTomorrow: false,
    never: false,
  };
}

/**
 * Last-seen label for a concept (past-facing).
 * @returns {{ label: string, never: boolean, isToday: boolean }}
 */
export function formatLastSeen(iso, lang) {
  void lang;
  if (!iso) return { label: '—', never: true, isToday: false };
  const diff = dayDiff(iso);
  if (diff == null) return { label: '—', never: true, isToday: false };
  const ago = -diff;
  if (ago <= 0) return { label: dt('todayShort'), never: false, isToday: true };
  if (ago === 1) return { label: dt('yesterdayShort'), never: false, isToday: false };
  return { label: dt('daysAgo', { count: ago }), never: false, isToday: false };
}

/** Day bucket label for grouping scheduled reviews in lists. */
export function formatReviewDayLabel(scheduledFor, lang) {
  void lang;
  if (!scheduledFor) return dt('unknownDate');
  const diff = dayDiff(scheduledFor);
  if (diff == null) return dt('unknownDate');
  if (diff < 0) {
    const n = Math.abs(diff);
    return n === 1 ? dt('overdueOne') : dt('overdueOther', { count: n });
  }
  if (diff === 0) return dt('today');
  if (diff === 1) return dt('tomorrow');
  if (diff <= 14) return dt('daysAhead', { count: diff });
  const d = toNoonDate(scheduledFor);
  return formatShortDate(d, i18n.language === 'fr' ? 'fr' : 'en');
}

/** Relative label for a scheduled review date (YYYY-MM-DD or ISO). Returns string + flags. */
export function formatNextReviewInfo(dateStr, lang) {
  void lang;
  if (!dateStr) {
    return { label: '—', isToday: false, isOverdue: false, isTomorrow: false, never: true };
  }
  const info = formatUpcomingReview(dateStr, lang);
  if (info) return { ...info, never: false };
  return { label: String(dateStr).slice(0, 10), isToday: false, isOverdue: false, isTomorrow: false, never: false };
}

/** @deprecated Use formatNextReviewInfo — kept for ⛔ skip-list callers during port. */
export function formatNextReview(dateStr, lang) {
  return formatNextReviewInfo(dateStr, lang).label;
}

/** Compact calendar day for revision rows. */
export function formatRevisionDate(scheduledFor, lang) {
  void lang;
  const info = formatUpcomingReview(scheduledFor, lang);
  if (!info) return '—';
  if (info.isToday || info.isTomorrow || info.isOverdue) return info.label;
  const d = toNoonDate(scheduledFor);
  return formatShortDate(d, i18n.language === 'fr' ? 'fr' : 'en');
}
