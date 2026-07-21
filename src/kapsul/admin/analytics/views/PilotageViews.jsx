import { useEffect, useState } from 'react';
import { fetchAlerts, fetchKPIs } from '../../analytics-api.js';
import {
  AdminBadge, AdminCard, AdminIcon, EmptyState, GhostBtn, PrimaryBtn, SectionHeader,
} from '../adminPrimitives.jsx';
import { PageKPI } from '../shared/PageKPI.jsx';
import { useAdminShell } from '../AdminShellContext.jsx';

const CRITICAL_AMBER = '#B45309';

const PRIORITY_MAP = {
  Critique: { color: CRITICAL_AMBER, bg: '#FFFBEB', border: '#FDE68A' },
  Important: { color: '#F97316', bg: '#FFF7ED', border: '#FED7AA' },
  'À surveiller': { color: '#CA8A04', bg: '#FEFCE8', border: '#FDE68A' },
  Résolu: { color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0' },
};

const REPORT_TEMPLATES = [
  { name: 'Rapport de classe', icon: 'graduation-cap', color: '#2563EB', bg: '#EFF6FF', desc: 'Progression, engagement et alertes par classe' },
  { name: 'Rapport étudiant', icon: 'user-check', color: '#16A34A', bg: '#F0FDF4', desc: 'Fiche individuelle avec maîtrise et historique IA' },
  { name: 'Activité IA', icon: 'activity', color: '#7C3AED', bg: '#F5F3FF', desc: 'Usage des agents IA par cours et par agent' },
  { name: 'Progression pédagogique', icon: 'trending-up', color: '#0891B2', bg: '#ECFEFF', desc: 'Évolution de la maîtrise des notions' },
  { name: 'Résultats d\'évaluations', icon: 'clipboard-check', color: '#F97316', bg: '#FFF7ED', desc: 'Scores et taux de réussite agrégés' },
  { name: 'Usage agents par cours', icon: 'pie-chart', color: '#6D28D9', bg: '#F5F3FF', desc: 'Répartition et déséquilibres IA par cours' },
];

export function AlertesView() {
  const { openRuleModal } = useAdminShell();
  const [alerts, setAlerts] = useState([]);
  const [kpis, setKpis] = useState(null);
  const [filter, setFilter] = useState('Toutes');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchAlerts(), fetchKPIs()]).then(([al, k]) => {
      if (cancelled) return;
      setAlerts(al?.alerts || []);
      setKpis(k);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  const filters = ['Toutes', 'Critique', 'Important', 'À surveiller', 'Résolu'];
  const shown = filter === 'Toutes'
    ? alerts
    : alerts.filter((a) => a.priority === filter);

  const kpiItems = [
    { label: 'Alertes actives', value: alerts.length || '—', icon: 'alert-circle', iconBg: '#FFFBEB', iconColor: CRITICAL_AMBER },
    { label: 'Sessions totales', value: kpis?.total_sessions, icon: 'activity', iconBg: '#EFF6FF', iconColor: '#2563EB' },
    { label: 'Messages échangés', value: kpis?.total_messages, icon: 'message-square', iconBg: '#F5F3FF', iconColor: '#7C3AED' },
    { label: 'Documents indexés', value: kpis?.indexed_documents, icon: 'file-text', iconBg: '#F0FDF4', iconColor: '#16A34A' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={kpiItems} />

      <AdminCard>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16, color: '#111827' }}>Toutes les alertes</div>
            <div style={{ fontSize: 13, color: '#6B7280', marginTop: 2 }}>Signaux pédagogiques détectés · actionnables</div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 4, background: '#F1F5F9', borderRadius: 10, padding: 4 }}>
              {filters.map((f) => {
                const p = PRIORITY_MAP[f];
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    style={{
                      padding: '5px 12px', borderRadius: 8, border: 'none', cursor: 'pointer',
                      fontFamily: 'inherit', fontWeight: 600, fontSize: 12,
                      background: filter === f ? (p?.bg || '#fff') : 'transparent',
                      color: filter === f ? (p?.color || '#1D4ED8') : '#6B7280',
                    }}
                  >
                    {f}
                  </button>
                );
              })}
            </div>
            <GhostBtn icon="download" small disabled>Exporter</GhostBtn>
          </div>
        </div>

        {loading && <EmptyState message="Chargement…" />}

        {!loading && shown.length === 0 && (
          <EmptyState message="Aucune donnée pour l'instant." />
        )}

        {!loading && shown.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {shown.map((a, i) => {
              const p = PRIORITY_MAP[a.priority] || PRIORITY_MAP['À surveiller'];
              return (
                <div
                  key={a.id || i}
                  style={{
                    display: 'flex', alignItems: 'flex-start', gap: 14,
                    background: '#FAFBFC', border: '1px solid #F1F5F9',
                    borderLeft: `4px solid ${a.border || p.color}`,
                    borderRadius: 12, padding: '14px 16px',
                    opacity: a.priority === 'Résolu' ? 0.65 : 1,
                  }}
                >
                  <div style={{
                    width: 34, height: 34, borderRadius: 10,
                    background: a.iconBg || p.bg,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  }}
                  >
                    <AdminIcon name={a.icon || 'alert-triangle'} size={16} color={a.iconColor || p.color} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                      <span style={{ fontWeight: 700, fontSize: 14, color: '#111827' }}>{a.title}</span>
                      {a.priority && <AdminBadge color={p.color} bg={p.bg} border={p.border} dot>{a.priority}</AdminBadge>}
                    </div>
                    <div style={{ fontSize: 13, color: '#6B7280', lineHeight: 1.55, marginBottom: 10 }}>{a.body}</div>
                    {a.priority !== 'Résolu' && a.action && (
                      <button
                        type="button"
                        onClick={a.action?.includes('règle') ? openRuleModal : undefined}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 5,
                          background: p.bg, color: p.color,
                          border: `1px solid ${p.border}`,
                          padding: '5px 10px', borderRadius: 8,
                          fontWeight: 600, fontSize: 12, fontFamily: 'inherit', cursor: 'pointer',
                        }}
                      >
                        <AdminIcon name={a.actionIcon || 'flag'} size={11} color={p.color} />
                        {a.action}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AdminCard>
    </div>
  );
}

export function RapportsView() {
  const [recent, setRecent] = useState([]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: 'Templates disponibles', value: REPORT_TEMPLATES.length, icon: 'file-text', iconBg: '#EFF6FF', iconColor: '#2563EB' },
        { label: 'Rapports générés', value: recent.length || '—', icon: 'download', iconBg: '#F5F3FF', iconColor: '#7C3AED' },
      ]} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 16 }}>
        <AdminCard>
          <SectionHeader
            title="Templates de rapports"
            subtitle="Générer un nouveau rapport en un clic"
            action={<PrimaryBtn icon="plus" disabled>Rapport personnalisé</PrimaryBtn>}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {REPORT_TEMPLATES.map((t) => (
              <div
                key={t.name}
                style={{
                  border: '1px solid #E5E7EB', borderRadius: 12, padding: '14px 16px',
                  display: 'flex', gap: 12, alignItems: 'flex-start',
                }}
              >
                <div style={{
                  width: 34, height: 34, borderRadius: 9, background: t.bg,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}
                >
                  <AdminIcon name={t.icon} size={16} color={t.color} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13, color: '#111827', marginBottom: 3 }}>{t.name}</div>
                  <div style={{ fontSize: 12, color: '#6B7280', lineHeight: 1.5 }}>{t.desc}</div>
                  <GhostBtn small disabled style={{ marginTop: 8 }}>Générer</GhostBtn>
                </div>
              </div>
            ))}
          </div>
        </AdminCard>

        <AdminCard>
          <SectionHeader title="Rapports récents" subtitle="" />
          {recent.length === 0 ? (
            <EmptyState message="Aucune donnée pour l'instant." />
          ) : (
            recent.map((r) => (
              <div key={r.name}>{r.name}</div>
            ))
          )}
        </AdminCard>
      </div>
    </div>
  );
}
