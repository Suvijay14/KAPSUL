import { i18n } from './setup.js';
import enCommon from './locales/en/common.json';
import { normalizeAppLang } from './useAppLanguage.js';

/**
 * Backward-compatible flat `t.key` proxy for unmigrated screens.
 * New code should use useTranslation('namespace') + ICU keys.
 */
export function createLegacyT(instance = i18n) {
  return new Proxy({}, {
    get(_, key) {
      if (key === 'then') return undefined;
      if (key === 'days') {
        return instance.t('days', { returnObjects: true, ns: 'common' });
      }
      const val = instance.t(String(key), { ns: 'common', defaultValue: '' });
      if (val !== String(key) && val !== '') return val;
      return instance.t(String(key));
    },
  });
}

/**
 * Swap French master-MD section titles / table headers when UI is English.
 * Body text stays in the source language (French SKEMA synthesis).
 * Full EN document text would require re-synthesis via Mistral — not done here.
 * Future: optional "Translate document" action (one Mistral call, cache EN variant).
 */
export function localizeMasterMarkdown(md, lang) {
  if (!md || normalizeAppLang(lang) === 'fr') return md;
  const t = enCommon;
  return md
    .replace(/Référence Maître/gi, 'Master Reference')
    .replace(/Résumé Exécutif/gi, t.executiveSummary)
    .replace(/Concepts Clés/gi, t.keyConcepts)
    .replace(/\|\s*CONCEPT\s*\|\s*D[ÉE]FINITION\s*\|/gi, `| ${t.conceptCol} | ${t.definitionCol} |`);
}

export function formatSelectedCourses(n, lang) {
  const prev = i18n.language;
  if (prev !== lang) i18n.changeLanguage(lang);
  const out = i18n.t('selectedCourses', { count: n, ns: 'common' });
  if (prev !== lang) i18n.changeLanguage(prev);
  return out.replace('{n}', String(n));
}
