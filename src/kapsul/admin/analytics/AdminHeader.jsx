import { useState } from 'react';
import { AdminIcon } from './adminPrimitives.jsx';

export const PAGE_META = {
  overview: { title: 'Vue d\'ensemble', sub: 'Pilotage pédagogique et activité IA' },
  alerts: { title: 'Alertes', sub: 'Signaux pédagogiques détectés · actionnables' },
  reports: { title: 'Rapports', sub: 'Templates et exports pédagogiques' },
  pedagogie: { title: 'Tableau pédagogique', sub: 'Maîtrise, rétention, transfert — mesure et gouvernance responsable' },
  'audit-pedagogique': { title: 'Audit pédagogique', sub: 'Fiche technique analytics — formules et limites' },
  audit: { title: 'Audit pédagogique', sub: 'Fiche technique analytics — formules et limites' },
  'referentiel-mesure': { title: 'Référentiel de mesure', sub: '11 dimensions Doc 2 §3 — statut de mesurabilité' },
  referentiel: { title: 'Référentiel de mesure', sub: '11 dimensions Doc 2 §3 — statut de mesurabilité' },
  'export-center': { title: 'Centre d\'export', sub: 'Exporter les données agrégées disponibles' },
  users: { title: 'Utilisateurs', sub: 'Gestion et suivi des apprenants' },
  classes: { title: 'Classes', sub: 'Vue d\'ensemble par classe' },
  groups: { title: 'Groupes', sub: 'Sous-groupes et comparaison' },
  progress: { title: 'Progression', sub: 'Maîtrise par notion — sans classement nominatif' },
  revisions: { title: 'Révisions', sub: 'Sessions planifiées et retards agrégés' },
  evals: { title: 'Évaluations', sub: 'Résultats agrégés par cohorte' },
  'ai-activity': { title: 'Activité IA', sub: 'Usage global des agents IA' },
  'ai-courses': { title: 'Usage par cours', sub: 'Répartition des agents par cours' },
  'ai-control': { title: 'Contrôle des modes', sub: 'Règles pédagogiques temporaires' },
  docs: { title: 'Documents', sub: 'Bibliothèque documentaire RAG' },
  supports: { title: 'Supports de cours', sub: 'Ressources pédagogiques de référence' },
  roles: { title: 'Rôles & permissions', sub: 'Matrice de référence — lecture seule' },
  integrations: { title: 'Intégrations', sub: 'Connecteurs LMS et outils tiers' },
  params: { title: 'Paramètres', sub: 'Rétention des données et configuration' },
};

function FilterSelect({ value, onChange, options, icon }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          background: '#fff', border: '1px solid #E5E7EB',
          padding: '7px 12px', borderRadius: 10,
          fontWeight: 500, fontSize: 12.5, color: '#374151',
          fontFamily: 'inherit', cursor: 'pointer', height: 38,
          whiteSpace: 'nowrap',
        }}
      >
        <AdminIcon name={icon} size={13} color="#9CA3AF" />
        {value}
        <AdminIcon name="chevron-down" size={13} color="#9CA3AF" />
      </button>
      {open && (
        <div style={{
          position: 'absolute', top: '110%', right: 0, zIndex: 50,
          background: '#fff', border: '1px solid #E5E7EB', borderRadius: 12,
          boxShadow: '0 8px 30px rgba(0,0,0,.1)', minWidth: 180, padding: 4,
        }}
        >
          {options.map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => { onChange(o); setOpen(false); }}
              style={{
                display: 'block', width: '100%', textAlign: 'left',
                padding: '8px 12px', borderRadius: 8, border: 'none',
                background: o === value ? '#EFF6FF' : 'transparent',
                color: o === value ? '#1D4ED8' : '#374151',
                fontWeight: o === value ? 600 : 400, fontSize: 13,
                fontFamily: 'inherit', cursor: 'pointer',
              }}
            >
              {o}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminHeader({
  activeView,
  period = 'Ce mois',
  setPeriod,
  selectedClass = 'Toutes les classes',
  setSelectedClass,
  classOptions = ['Toutes les classes'],
}) {
  const [searchFocused, setSearchFocused] = useState(false);
  const meta = PAGE_META[activeView] || { title: 'Kapsul Admin', sub: 'Centre de pilotage pédagogique' };

  return (
    <div style={{
      height: 72, background: '#FFFFFF',
      borderBottom: '1px solid #E5E7EB',
      display: 'flex', alignItems: 'center',
      padding: '0 28px', gap: 16, flexShrink: 0,
    }}
    >
      <div style={{ minWidth: 240 }}>
        <div style={{ fontWeight: 700, fontSize: 18, color: '#111827', letterSpacing: '-0.01em', lineHeight: 1 }}>{meta.title}</div>
        <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>{meta.sub}</div>
      </div>

      <div style={{
        flex: 1, maxWidth: 420,
        display: 'flex', alignItems: 'center', gap: 8,
        background: '#F8FAFC', border: `1px solid ${searchFocused ? '#93C5FD' : '#E5E7EB'}`,
        borderRadius: 12, padding: '0 14px', height: 40,
        transition: 'border-color 200ms',
      }}
      >
        <AdminIcon name="search" size={15} color="#9CA3AF" />
        <input
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          placeholder="Rechercher un étudiant, une classe, un cours…"
          style={{
            flex: 1, border: 'none', outline: 'none', background: 'transparent',
            fontSize: 13, color: '#111827', fontFamily: 'inherit',
          }}
        />
      </div>

      <div style={{ flex: 1 }} />

      {setPeriod && (
        <FilterSelect
          value={period}
          onChange={setPeriod}
          options={['Cette semaine', 'Ce mois', 'Semestre']}
          icon="calendar"
        />
      )}
      {setSelectedClass && classOptions.length > 0 && (
        <FilterSelect
          value={selectedClass}
          onChange={setSelectedClass}
          options={classOptions}
          icon="graduation-cap"
        />
      )}
    </div>
  );
}
