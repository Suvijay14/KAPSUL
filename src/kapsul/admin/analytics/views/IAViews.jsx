import { useEffect, useState } from 'react';
import {
  fetchAgentDistribution, fetchAiRules, fetchKPIs, fetchTokenUsage,
} from '../../analytics-api.js';
import {
  AdminCard, EmptyState, GhostBtn, PrimaryBtn, SectionHeader, AdminBadge, AdminIcon,
} from '../adminPrimitives.jsx';
import { PageKPI } from '../shared/PageKPI.jsx';
import { AgentsModule } from '../dashboard/AgentsModule.jsx';
import { buildConic } from '../dashboard/ActivityCharts.jsx';
import { useAdminShell } from '../AdminShellContext.jsx';

function MiniDonut({ segments, total }) {
  if (!segments?.length) {
    return <EmptyState message="Aucune donnée pour l'instant." />;
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <div style={{
          width: 120, height: 120, borderRadius: '50%',
          background: `conic-gradient(${buildConic(segments)})`,
        }}
        />
        <div style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
          width: 70, height: 70, borderRadius: '50%', background: '#fff',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        }}
        >
          <div style={{ fontWeight: 800, fontSize: 14, color: '#111827' }}>
            {total != null ? Number(total).toLocaleString('fr-FR') : '—'}
          </div>
          <div style={{ fontSize: 9, color: '#9CA3AF' }}>total</div>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
        {segments.map((a) => (
          <div key={a.label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 10, height: 10, borderRadius: 2, background: a.color, flexShrink: 0 }} />
            <span style={{ fontSize: 12, color: '#374151', flex: 1 }}>{a.label}</span>
            <span style={{ fontSize: 12, fontWeight: 700, color: a.color }}>{a.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ActiviteIAView() {
  const { openRuleModal } = useAdminShell();
  const [segments, setSegments] = useState(null);
  const [total, setTotal] = useState(null);
  const [kpis, setKpis] = useState(null);
  const [tokens, setTokens] = useState(null);

  useEffect(() => {
    Promise.all([fetchAgentDistribution(), fetchKPIs(), fetchTokenUsage()]).then(([agents, k, t]) => {
      if (agents?.segments) {
        setSegments(agents.segments);
        setTotal(agents.total);
      }
      setKpis(k);
      setTokens(t);
    });
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: 'Messages échangés', value: kpis?.total_messages, icon: 'zap', iconBg: '#F5F3FF', iconColor: '#7C3AED' },
        { label: 'Sessions totales', value: kpis?.total_sessions, icon: 'message-square', iconBg: '#EFF6FF', iconColor: '#2563EB' },
        { label: 'Tokens utilisés', value: tokens?.tokens_used, icon: 'activity', iconBg: '#F0FDF4', iconColor: '#16A34A' },
      ]} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <AdminCard>
          <SectionHeader title="Répartition globale des agents IA" subtitle="Toutes classes · période sélectionnée" />
          <MiniDonut segments={segments} total={total} />
        </AdminCard>
        <AdminCard>
          <SectionHeader title="Insight IA" subtitle="Recommandations pédagogiques" />
          <EmptyState
            message="Données insuffisantes pour générer un insight global."
            action={<PrimaryBtn icon="flag" onClick={openRuleModal}>Créer une règle</PrimaryBtn>}
          />
        </AdminCard>
      </div>
    </div>
  );
}

export function UsageParCoursView() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <AgentsModule />
    </div>
  );
}

function StatusBadge({ status }) {
  const map = {
    Actif: { color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0' },
    Planifié: { color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE' },
    Expiré: { color: '#6B7280', bg: '#F9FAFB', border: '#E5E7EB' },
  };
  const s = map[status] || map.Planifié;
  return <AdminBadge color={s.color} bg={s.bg} border={s.border} dot>{status || '—'}</AdminBadge>;
}

export function ControleModesView() {
  const { openRuleModal } = useAdminShell();
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAiRules().then((res) => {
      setRules(res?.rules || []);
      setLoading(false);
    });
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: 'Règles actives', value: rules.filter((r) => r.status === 'Actif').length || '—', icon: 'flag', iconBg: '#EFF6FF', iconColor: '#2563EB' },
        { label: 'Règles totales', value: rules.length || '—', icon: 'sliders', iconBg: '#F5F3FF', iconColor: '#7C3AED' },
      ]} />

      <AdminCard>
        <SectionHeader
          title="Contrôle des modes IA"
          subtitle="Règles pédagogiques temporaires par cours"
          action={<PrimaryBtn icon="plus" onClick={openRuleModal}>Créer une règle pédagogique</PrimaryBtn>}
        />

        {loading && <EmptyState message="Chargement…" />}
        {!loading && rules.length === 0 && (
          <EmptyState message="Aucune règle configurée pour l'instant." action={<PrimaryBtn icon="plus" onClick={openRuleModal}>Créer une règle</PrimaryBtn>} />
        )}

        {!loading && rules.length > 0 && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                  {['Cours', 'Mode encadré', 'Population', 'Période', 'Motif', 'Statut', 'Actions'].map((h) => (
                    <th key={h} style={{
                      padding: '8px 12px', textAlign: 'left', fontSize: 11, fontWeight: 700,
                      color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap',
                    }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rules.map((r, i) => (
                  <tr key={r.id || i} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
                    <td style={{ padding: '12px', fontWeight: 600 }}>{r.course || '—'}</td>
                    <td style={{ padding: '12px' }}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: 5,
                        background: `${r.modeColor || '#2563EB'}18`, color: r.modeColor || '#2563EB',
                        border: `1px solid ${r.modeColor || '#2563EB'}44`,
                        padding: '3px 8px', borderRadius: 9999, fontSize: 11, fontWeight: 700,
                      }}
                      >
                        <AdminIcon name="lock" size={10} color={r.modeColor || '#2563EB'} />
                        {r.mode || '—'}
                      </span>
                    </td>
                    <td style={{ padding: '12px', color: '#374151' }}>{r.population || r.pop || '—'}</td>
                    <td style={{ padding: '12px', color: '#6B7280', whiteSpace: 'nowrap' }}>{r.period || '—'}</td>
                    <td style={{ padding: '12px', color: '#6B7280', maxWidth: 200, fontStyle: 'italic', fontSize: 12 }}>{r.motif || '—'}</td>
                    <td style={{ padding: '12px' }}><StatusBadge status={r.status} /></td>
                    <td style={{ padding: '12px' }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <GhostBtn icon="edit" small disabled>Modifier</GhostBtn>
                        <button
                          type="button"
                          style={{
                            background: '#FFFBEB', color: '#B45309', border: '1px solid #FDE68A',
                            padding: '5px 10px', borderRadius: 8, fontWeight: 600, fontSize: 11,
                            fontFamily: 'inherit', cursor: 'pointer',
                          }}
                        >
                          Désactiver
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>
    </div>
  );
}
