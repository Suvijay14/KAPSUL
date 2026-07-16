import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

/** Canonical UI language — only `fr` and `en` are supported. */
export function normalizeAppLang(l) {
  return l === 'en' ? 'en' : 'fr';
}

/**
 * Single language source for the app shell and chat.
 * i18n is authoritative; URL hash is synced from KapsulProvider.
 */
export function useAppLanguage() {
  const { i18n: inst } = useTranslation();
  const lang = normalizeAppLang(inst.resolvedLanguage || inst.language);
  const fr = lang === 'fr';
  const setLang = useCallback((next) => {
    void inst.changeLanguage(normalizeAppLang(next));
  }, [inst]);
  return { lang, fr, setLang, i18n: inst };
}
