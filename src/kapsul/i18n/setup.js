import i18n from 'i18next';
import ICU from 'i18next-icu';
import { initReactI18next } from 'react-i18next';
import frCommon from './locales/fr/common.json';
import enCommon from './locales/en/common.json';
import frHub from './locales/fr/hub.json';
import enHub from './locales/en/hub.json';
import frDates from './locales/fr/dates.json';
import enDates from './locales/en/dates.json';
import frOrganiser from './locales/fr/organiser.json';
import enOrganiser from './locales/en/organiser.json';
import frNav from './locales/fr/nav.json';
import enNav from './locales/en/nav.json';
import frAdmin from '../admin/i18n/locales/fr/admin.json';
import enAdmin from '../admin/i18n/locales/en/admin.json';

/** SKEMA pilot — French UI is the institutional default. */
export const FALLBACK_LNG = 'fr';

export const I18N_NAMESPACES = ['common', 'hub', 'dates', 'organiser', 'nav', 'editor', 'admin'];

let initialized = false;

export function initI18n(lng = FALLBACK_LNG) {
  if (initialized) {
    if (i18n.language !== lng) return i18n.changeLanguage(lng);
    return Promise.resolve(i18n);
  }
  initialized = true;

  return i18n
    .use(ICU)
    .use(initReactI18next)
    .init({
      resources: {
        fr: {
          common: frCommon,
          hub: frHub,
          dates: frDates,
          organiser: frOrganiser,
          nav: frNav,
          admin: frAdmin,
        },
        en: {
          common: enCommon,
          hub: enHub,
          dates: enDates,
          organiser: enOrganiser,
          nav: enNav,
          admin: enAdmin,
        },
      },
      lng,
      fallbackLng: FALLBACK_LNG,
      defaultNS: 'common',
      ns: I18N_NAMESPACES,
      interpolation: { escapeValue: false },
      react: { useSuspense: false },
    });
}

export { i18n };
