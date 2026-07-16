/**
 * @deprecated Import from `./i18n/index.js` instead.
 * Kept for backward-compatible imports during migration.
 */
import frCommon from './i18n/locales/fr/common.json';
import enCommon from './i18n/locales/en/common.json';

export const KAPSUL_I18N = { fr: frCommon, en: enCommon };

export {
  initI18n,
  i18n,
  createLegacyT,
  localizeMasterMarkdown,
  formatSelectedCourses,
} from './i18n/index.js';
