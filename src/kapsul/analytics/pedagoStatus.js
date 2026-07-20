/** Doc 2 §6.4 — shared pedagogical status enum (teacher analytics). */

export const PEDAGO_STATUS = {
  maitrise_maintenue: {
    label: 'Maîtrisé et maintenu',
    color: '#16A34A',
    bg: '#F0FDF4',
    border: '#86EFAC',
  },
  en_consolidation: {
    label: 'En consolidation',
    color: '#2563EB',
    bg: '#EFF6FF',
    border: '#93C5FD',
  },
  a_etayer: {
    label: 'À étayer',
    color: '#D97706',
    bg: '#FFFBEB',
    border: '#FDE68A',
  },
  a_observer: {
    label: 'À observer davantage',
    color: '#64748B',
    bg: '#F8FAFC',
    border: '#CBD5E1',
  },
  donnees_insuffisantes: {
    label: 'Données insuffisantes',
    color: '#9CA3AF',
    bg: '#F9FAFB',
    border: '#E5E7EB',
  },
};

const LABEL_TO_KEY = Object.fromEntries(
  Object.entries(PEDAGO_STATUS).map(([key, val]) => [val.label, key]),
);

export function resolvePedagoStatusKey(status) {
  if (!status) return 'donnees_insuffisantes';
  if (PEDAGO_STATUS[status]) return status;
  return LABEL_TO_KEY[status] || 'donnees_insuffisantes';
}

export function pedagoStatusLabel(key) {
  const resolved = resolvePedagoStatusKey(key);
  return PEDAGO_STATUS[resolved]?.label || PEDAGO_STATUS.donnees_insuffisantes.label;
}

export function pedagoStatusStyle(key) {
  const resolved = resolvePedagoStatusKey(key);
  return PEDAGO_STATUS[resolved] || PEDAGO_STATUS.donnees_insuffisantes;
}
