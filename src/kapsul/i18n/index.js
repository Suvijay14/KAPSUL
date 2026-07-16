/**
 * Shared i18n module for Kapsul — Steps 1–4 ports import from here.
 *
 * ICU plural conventions:
 * - Key by meaning: hub:activeCourses, not coursActifs
 * - One key = one complete phrase (noun + adjective agreement in FR)
 * - Use CLDR one/other; =0 only when zero copy genuinely differs
 * - Never concatenate translated fragments
 *
 * Namespaces: common | hub | dates | organiser | nav | editor
 * fallbackLng: fr (SKEMA pilot)
 */
export { initI18n, i18n, FALLBACK_LNG, I18N_NAMESPACES } from './setup.js';
export {
  formatNumber,
  formatPercent,
  formatDate,
  formatShortDate,
  formatWeekdayShort,
  localeTag,
} from './formatters.js';
export {
  formatUpcomingReview,
  formatLastSeen,
  formatReviewDayLabel,
  formatNextReviewInfo,
  formatNextReview,
  formatRevisionDate,
} from './relativeDates.js';
export { createLegacyT, localizeMasterMarkdown, formatSelectedCourses } from './legacy.js';
export { normalizeAppLang, useAppLanguage } from './useAppLanguage.js';
