/**
 * Intl-based formatters — use these instead of hand-rolled separators/spacing.
 * @param {'fr'|'en'} lang
 */

export function localeTag(lang) {
  return lang === 'fr' ? 'fr-FR' : 'en-US';
}

export function formatNumber(value, lang, options = {}) {
  if (value == null || Number.isNaN(Number(value))) return '—';
  return new Intl.NumberFormat(localeTag(lang), options).format(Number(value));
}

export function formatPercent(value, lang, options = {}) {
  if (value == null || Number.isNaN(Number(value))) return '—';
  const n = Number(value);
  const asFraction = n <= 1 && n >= 0 ? n : n / 100;
  return new Intl.NumberFormat(localeTag(lang), {
    style: 'percent',
    maximumFractionDigits: 0,
    ...options,
  }).format(asFraction);
}

export function formatDate(value, lang, options = {}) {
  if (!value) return '—';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(localeTag(lang), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...options,
  }).format(d);
}

export function formatShortDate(value, lang, options = {}) {
  if (!value) return '—';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(localeTag(lang), {
    day: 'numeric',
    month: 'short',
    ...options,
  }).format(d);
}

export function formatWeekdayShort(value, lang) {
  if (!value) return '—';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(localeTag(lang), { weekday: 'short' })
    .format(d)
    .replace('.', '');
}
