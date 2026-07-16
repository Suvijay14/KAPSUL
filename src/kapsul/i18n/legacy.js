import { i18n } from './setup.js';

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

/** Replace common French master-MD headings when UI is English (API content may stay FR). */
export function localizeMasterMarkdown(md, lang) {
  if (!md || lang === 'fr') return md;
  const t = createLegacyT();
  return md
    .replace(/Résumé Exécutif/g, t.executiveSummary)
    .replace(/Concepts Clés/g, t.keyConcepts)
    .replace(/\|\s*CONCEPT\s*\|\s*DÉFINITION\s*\|/g, `| ${t.conceptCol} | ${t.definitionCol} |`);
}

export function formatSelectedCourses(n, lang) {
  const prev = i18n.language;
  if (prev !== lang) i18n.changeLanguage(lang);
  const out = i18n.t('selectedCourses', { count: n, ns: 'common' });
  if (prev !== lang) i18n.changeLanguage(prev);
  return out.replace('{n}', String(n));
}
