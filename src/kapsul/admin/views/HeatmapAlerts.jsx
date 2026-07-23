import React, { useState } from 'react';
import { AdminIcon, AdminBadge, AdminCard, SectionHeader } from '../design/primitives.jsx';


// ── Heatmap ──────────────────────────────────────────────────────────
const NOTIONS = ['Charge intrinsèque','Charge extrinsèque','Charge essentielle','Mémoire de travail','Apprentissage profond'];
const GROUPS = ['Groupe A','Groupe B','Groupe C','Moyenne'];
const HEAT_DATA = [
  [82, 74, 61, 72],
  [58, 63, 49, 56],
  [76, 71, 67, 71],
  [69, 65, 52, 62],
  [73, 68, 57, 66],
];

const heatColor = (v) => {
  if (v >= 75) return { bg: '#DCFCE7', text: '#166534', border: '#86EFAC' };
  if (v >= 60) return { bg: '#FEF9C3', text: '#854D0E', border: '#FDE68A' };
  return { bg: '#FEE2E2', text: '#991B1B', border: '#FECACA' };
};

export const HeatmapModule = () => (
  <AdminCard>
    <SectionHeader
      title="Maîtrise des notions par classe"
      subtitle="Score de maîtrise moyen par notion et par groupe"
      action={
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 8, fontSize: 11 }}>
            {[{ label: 'Maîtrisé ≥75%', bg: '#DCFCE7', text: '#16A34A', border: '#86EFAC' }, { label: 'À consolider', bg: '#FEF9C3', text: '#CA8A04', border: '#FDE68A' }, { label: 'Critique', bg: '#FEE2E2', text: '#DC2626', border: '#FECACA' }].map(l => (
              <div key={l.label} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <div style={{ width: 10, height: 10, borderRadius: 3, background: l.bg, border: `1px solid ${l.border}` }} />
                <span style={{ color: l.text, fontWeight: 600 }}>{l.label}</span>
              </div>
            ))}
          </div>
        </div>
      }
    />
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 4 }}>
        <thead>
          <tr>
            <th style={{ width: 200, textAlign: 'left', padding: '4px 8px', fontSize: 11, color: '#9CA3AF', fontWeight: 600 }}>Notion</th>
            {GROUPS.map(g => (
              <th key={g} style={{ textAlign: 'center', padding: '4px 8px', fontSize: 11, color: '#374151', fontWeight: 700 }}>{g}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {NOTIONS.map((n, ni) => (
            <tr key={n}>
              <td style={{ padding: '4px 8px', fontSize: 13, color: '#374151', fontWeight: 500, whiteSpace: 'nowrap' }}>{n}</td>
              {HEAT_DATA[ni].map((v, gi) => {
                const c = heatColor(v);
                const isAvg = gi === 3;
                return (
                  <td key={gi} style={{ textAlign: 'center', padding: 3 }}>
                    <div style={{
                      background: c.bg, color: c.text,
                      border: `1px solid ${c.border}`,
                      borderRadius: 8, padding: '10px 0',
                      fontWeight: isAvg ? 800 : 700, fontSize: isAvg ? 14 : 13,
                      minWidth: isAvg ? 90 : 80,
                      opacity: isAvg ? 1 : 0.9,
                      outline: isAvg ? `2px solid ${c.border}` : 'none',
                    }}>
                      {v}%
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </AdminCard>
);

// ── Alerts ──────────────────────────────────────────────────────────
const ALERTS = [
  {
    type: 'critical', icon: 'alert-triangle', borderColor: '#DC2626',
    iconBg: '#FEF2F2', iconColor: '#DC2626',
    title: 'Notion à consolider',
    body: '62% des étudiants ont échoué aux questions liées à la Charge extrinsèque.',
    action: 'Créer un exercice ciblé', actionIcon: 'plus',
  },
  {
    type: 'orange', icon: 'trending-down', borderColor: '#F97316',
    iconBg: '#FFF7ED', iconColor: '#F97316',
    title: 'Groupe B · −24% d\'activité',
    body: 'L\'activité du Groupe B diminue depuis 7 jours consécutifs.',
    action: 'Voir les étudiants', actionIcon: 'users',
  },
  {
    type: 'purple', icon: 'zap', borderColor: '#7C3AED',
    iconBg: '#F5F3FF', iconColor: '#7C3AED',
    title: 'Usage IA déséquilibré',
    body: 'Charge cognitive CM3 · 58% Explication / 7% Vérification. Déséquilibre détecté.',
    action: 'Activer une règle', actionIcon: 'flag',
  },
  {
    type: 'yellow', icon: 'repeat', borderColor: '#EAB308',
    iconBg: '#FEFCE8', iconColor: '#CA8A04',
    title: 'Révisions insuffisantes',
    body: 'Seulement 31% des étudiants ont utilisé le mode Révision cette semaine.',
    action: 'Planifier une session', actionIcon: 'calendar',
  },
];

const AlertCard = ({ a, onAction }) => {
  const [hov, setHov] = useState(false);
  return (
    <div
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background: '#fff', border: '1px solid #F1F5F9',
        borderLeft: `4px solid ${a.borderColor}`,
        borderRadius: 12, padding: '14px 16px',
        boxShadow: hov ? '0 4px 16px rgba(15,23,42,.08)' : '0 1px 4px rgba(15,23,42,.04)',
        transition: 'box-shadow 150ms',
        display: 'flex', alignItems: 'flex-start', gap: 12,
      }}>
      <div style={{ width: 32, height: 32, borderRadius: 9, background: a.iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <AdminIcon name={a.icon} size={15} color={a.iconColor} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 13.5, color: '#111827', marginBottom: 4 }}>{a.title}</div>
        <div style={{ fontSize: 12.5, color: '#6B7280', lineHeight: 1.5, marginBottom: 10 }}>{a.body}</div>
        <button onClick={onAction} style={{
          display: 'inline-flex', alignItems: 'center', gap: 5,
          background: a.iconBg, color: a.iconColor,
          border: `1px solid ${a.borderColor}44`,
          padding: '6px 11px', borderRadius: 8,
          fontWeight: 600, fontSize: 12, fontFamily: 'inherit', cursor: 'pointer',
        }}>
          <AdminIcon name={a.actionIcon} size={12} color={a.iconColor} />{a.action}
        </button>
      </div>
    </div>
  );
};

export const AlertsModule = ({ onCreateRule }) => (
  <AdminCard>
    <SectionHeader
      title="Alertes intelligentes"
      subtitle="Signaux détectés · action recommandée"
      action={<AdminBadge color="#DC2626" bg="#FEF2F2" border="#FECACA" dot>4 actives</AdminBadge>}
    />
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
      {ALERTS.map((a, i) => (
        <AlertCard key={i} a={a} onAction={a.action.includes('règle') ? onCreateRule : undefined} />
      ))}
    </div>
  </AdminCard>
);

// ── Quick actions ───────────────────────────────────────────────────
const QUICK_ACTIONS = [
  { label: 'Créer une classe',        icon: 'graduation-cap', color: '#2563EB' },
  { label: 'Inviter des utilisateurs', icon: 'user-plus',     color: '#0891B2' },
  { label: 'Exporter un rapport',     icon: 'download',       color: '#16A34A' },
  { label: 'Créer une règle',         icon: 'flag',           color: '#7C3AED' },
  { label: 'Session de révision',     icon: 'repeat',         color: '#6D28D9' },
  { label: 'Étudiants à accompagner', icon: 'user-check',     color: '#F97316' },
];

export const QuickActions = ({ onCreateRule }) => (
  <AdminCard padding={16}>
    <div style={{ fontSize: 12, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>Actions rapides</div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {QUICK_ACTIONS.map((a, i) => (
        <button key={i}
          onClick={a.label.includes('règle') ? onCreateRule : undefined}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 7,
            background: '#F8FAFC', border: '1px solid #E5E7EB',
            padding: '8px 14px', borderRadius: 10,
            fontWeight: 500, fontSize: 12.5, color: '#374151',
            fontFamily: 'inherit', cursor: 'pointer',
            transition: 'all 150ms',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = a.color + '12'; e.currentTarget.style.borderColor = a.color + '44'; e.currentTarget.style.color = a.color; }}
          onMouseLeave={e => { e.currentTarget.style.background = '#F8FAFC'; e.currentTarget.style.borderColor = '#E5E7EB'; e.currentTarget.style.color = '#374151'; }}>
          <AdminIcon name={a.icon} size={14} color={a.color} />
          {a.label}
        </button>
      ))}
    </div>
  </AdminCard>
);
