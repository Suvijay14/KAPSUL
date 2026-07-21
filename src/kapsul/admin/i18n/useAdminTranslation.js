import { useTranslation } from 'react-i18next';
import { useAdminLanguage } from './AdminLanguageProvider.jsx';
import { ADMIN_I18N_NS } from './constants.js';

/** Admin-scoped t() — does not mutate global student i18n language. */
export function useAdminTranslation() {
  const { lang, setLang } = useAdminLanguage();
  const { t, i18n } = useTranslation(ADMIN_I18N_NS, { lng: lang });
  return { t, lang, setLang, i18n };
}

export function adminLocaleFor(lang) {
  return lang === 'en' ? 'en-GB' : 'fr-FR';
}
