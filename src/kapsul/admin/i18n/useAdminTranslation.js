import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminLanguage } from './AdminLanguageProvider.jsx';
import { ADMIN_I18N_NS } from './constants.js';

/** i18next-icu leaves {{var}} literals — manual pass for admin JSON placeholders. */
export function interpolateAdmin(str, params = {}) {
  if (!str || typeof str !== 'string' || !params || typeof params !== 'object') return str;
  return str.replace(/\{\{(\w+)\}\}/g, (_, key) => (
    params[key] != null ? String(params[key]) : `{{${key}}}`
  ));
}

/** Admin-scoped t() — does not mutate global student i18n language. */
export function useAdminTranslation() {
  const { lang, setLang } = useAdminLanguage();
  const { t: i18nT, i18n } = useTranslation(ADMIN_I18N_NS, { lng: lang });

  const t = useCallback((key, paramsOrOptions, maybeOptions) => {
    let params = null;
    let options = maybeOptions;
    if (paramsOrOptions != null && typeof paramsOrOptions === 'object' && !Array.isArray(paramsOrOptions)) {
      const looksLikeOptions = (
        'defaultValue' in paramsOrOptions
        || 'count' in paramsOrOptions
        || 'context' in paramsOrOptions
        || 'lng' in paramsOrOptions
        || 'ns' in paramsOrOptions
        || 'replace' in paramsOrOptions
        || 'postProcess' in paramsOrOptions
      );
      if (looksLikeOptions && maybeOptions === undefined) {
        options = paramsOrOptions;
      } else {
        params = paramsOrOptions;
      }
    }
    const raw = i18nT(key, options);
    if (params) return interpolateAdmin(raw, params);
    return raw;
  }, [i18nT]);

  return { t, lang, setLang, i18n };
}

export function adminLocaleFor(lang) {
  return lang === 'en' ? 'en-GB' : 'fr-FR';
}

const PEDAGO_STATUS_MAP = {
  'Maîtrisé et maintenu': 'maitrise_maintenue',
  'En consolidation': 'en_consolidation',
  'À étayer': 'a_etayer',
  'À observer davantage': 'a_observer',
  'Données insuffisantes': 'donnees_insuffisantes',
};

const RULE_STATUS_MAP = {
  Actif: 'active',
  Planifié: 'scheduled',
  Expiré: 'expired',
  Suspendu: 'suspended',
  Conflit: 'conflict',
};

const VALIDATION_STATUS_MAP = {
  'En attente': 'pending',
  Accepté: 'accepted',
  Modifié: 'modified',
  Refusé: 'declined',
};

/** Translate AI agent names used as seed-data keys. */
export function translateAgent(t, agent) {
  return t(`agents.${agent}`, agent);
}

/** Translate pedagogical status labels from French seed keys. */
export function translatePedagoStatus(t, status) {
  const key = PEDAGO_STATUS_MAP[status];
  return key ? t(`pedagoStatus.${key}`) : status;
}

/** Translate AI rule status labels from French seed keys. */
export function translateRuleStatus(t, status) {
  const key = RULE_STATUS_MAP[status];
  return key ? t(`statusLabels.${key}`) : status;
}

/** Translate human-validation status labels from French seed keys. */
export function translateValidationStatus(t, status) {
  const key = VALIDATION_STATUS_MAP[status];
  return key ? t(`statusLabels.${key}`) : status;
}
