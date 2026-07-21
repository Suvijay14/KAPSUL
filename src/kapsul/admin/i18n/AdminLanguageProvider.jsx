import {
  createContext, useCallback, useContext, useMemo, useState,
} from 'react';
import {
  ADMIN_LANG_DEFAULT,
  ADMIN_LANG_STORAGE_KEY,
  normalizeAdminLang,
  readStoredAdminLang,
} from './constants.js';

const AdminLanguageContext = createContext(null);

/**
 * Admin language is independent per-surface (kapsul_admin_lang).
 * Same user may prefer FR on /admin and EN on /app — we do not sync
 * with student hash lang or global i18next.language.
 */
export function AdminLanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => readStoredAdminLang());

  const setLang = useCallback((next) => {
    const normalized = normalizeAdminLang(next);
    setLangState(normalized);
    try {
      localStorage.setItem(ADMIN_LANG_STORAGE_KEY, normalized);
    } catch {
      /* private mode */
    }
  }, []);

  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);

  return (
    <AdminLanguageContext.Provider value={value}>
      {children}
    </AdminLanguageContext.Provider>
  );
}

export function useAdminLanguage() {
  const ctx = useContext(AdminLanguageContext);
  if (!ctx) {
    return { lang: ADMIN_LANG_DEFAULT, setLang: () => {} };
  }
  return ctx;
}
