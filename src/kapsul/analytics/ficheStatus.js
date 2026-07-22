/** Victor Sheet 3 — 4 Fiche tab statuses (distinct from Doc 2 §6.4). */

export const FICHE_STATUS = {
  developpe: {
    label: 'Développé',
    color: '#16A34A',
    bg: '#F0FDF4',
    border: '#86EFAC',
  },
  intermediaire: {
    label: 'Intermédiaire',
    color: '#2563EB',
    bg: '#EFF6FF',
    border: '#93C5FD',
  },
  a_consolider: {
    label: 'À consolider',
    color: '#D97706',
    bg: '#FFFBEB',
    border: '#FDE68A',
  },
  donnees_insuffisantes: {
    label: 'Données insuffisantes',
    color: '#9CA3AF',
    bg: '#F9FAFB',
    border: '#E5E7EB',
  },
};

export function resolveFicheStatusKey(status) {
  if (!status) return 'donnees_insuffisantes';
  if (FICHE_STATUS[status]) return status;
  const labelMatch = Object.entries(FICHE_STATUS).find(([, v]) => v.label === status);
  return labelMatch ? labelMatch[0] : 'donnees_insuffisantes';
}

export function ficheStatusStyle(status) {
  const key = resolveFicheStatusKey(status);
  return FICHE_STATUS[key] || FICHE_STATUS.donnees_insuffisantes;
}
