/** Admin surface language — independent from student hash/lang state. */
export const ADMIN_LANG_STORAGE_KEY = 'kapsul_admin_lang';
export const ADMIN_LANG_DEFAULT = 'fr';
export const ADMIN_I18N_NS = 'admin';

export const ADMIN_PERIOD_KEYS = ['week', 'month', 'semester'];
export const ALL_CLASSES_KEY = '__all__';

export function normalizeAdminLang(value) {
  const raw = (value || '').trim().toLowerCase();
  return raw === 'en' ? 'en' : 'fr';
}

export function readStoredAdminLang() {
  if (typeof localStorage === 'undefined') return ADMIN_LANG_DEFAULT;
  return normalizeAdminLang(localStorage.getItem(ADMIN_LANG_STORAGE_KEY));
}
