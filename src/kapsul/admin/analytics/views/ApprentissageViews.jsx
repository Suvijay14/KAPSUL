import { useEffect, useState } from 'react';
import { fetchTableauPedagogique } from '../teacher-analytics-api.js';
import {
  AdminBadge, AdminCard, EmptyState, GhostBtn, PedagoStatusBadge, PrimaryBtn, SectionHeader,
} from '../adminPrimitives.jsx';
import { PageKPI } from '../shared/PageKPI.jsx';

function MasteryDot({ v }) {
  if (v == null) return <span style={{ fontSize: 11, color: '#9CA3AF' }}>—</span>;
  const color = v >= 70 ? '#16A34A' : v >= 55 ? '#F97316' : '#B45309';
  const bg = v >= 70 ? '#F0FDF4' : v >= 55 ? '#FFF7ED' : '#FFFBEB';
  return (
    <div style={{
      width: 52, height: 28, borderRadius: 7, background: bg,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontWeight: 700, fontSize: 12, color,
    }}
    >
      {v}%
    </div>
  );
}

export function ProgressionView() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchTableauPedagogique()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const notions = data?.competencies || data?.competences || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: 'Compétences suivies', value: notions.length || '—', icon: 'trending-up', iconBg: '#F0FDF4', iconColor: '#16A34A' },
      ]} />

      <AdminCard>
        <SectionHeader
          title="Maîtrise par notion"
          subtitle="Score agrégé · sans classement nominatif"
          action={<GhostBtn icon="download" small disabled>Exporter</GhostBtn>}
        />
        {loading && <EmptyState message="Chargement…" />}
        {!loading && notions.length === 0 && (
          <EmptyState message="Données insuffisantes pour afficher la progression." />
        )}
        {!loading && notions.length > 0 && (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                {['Notion', 'Maîtrise', 'Statut'].map((h) => (
                  <th key={h} style={{
                    padding: '8px 10px', textAlign: 'left', fontSize: 11, fontWeight: 700,
                    color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em',
                  }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {notions.map((n, i) => (
                <tr key={n.name || n.label || i} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
                  <td style={{ padding: '10px', fontWeight: 600, color: '#111827' }}>{n.name || n.label}</td>
                  <td style={{ padding: '10px' }}><MasteryDot v={n.maitrise ?? n.mastery} /></td>
                  <td style={{ padding: '10px' }}><PedagoStatusBadge status={n.statut || n.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </AdminCard>
    </div>
  );
}

export function RevisionsView() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: 'Sessions de révision', value: '—', icon: 'repeat', iconBg: '#F5F3FF', iconColor: '#7C3AED' },
        { label: 'Taux de complétion', value: '—', icon: 'target', iconBg: '#F0FDF4', iconColor: '#16A34A' },
      ]} />
      <AdminCard>
        <SectionHeader title="Révisions" subtitle="Sessions planifiées et retards agrégés" />
        <EmptyState message="Aucune donnée pour l'instant." />
      </AdminCard>
    </div>
  );
}

export function EvaluationsView() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: 'Évaluations', value: '—', icon: 'clipboard-check', iconBg: '#FFF7ED', iconColor: '#F97316' },
      ]} />
      <AdminCard>
        <SectionHeader title="Évaluations" subtitle="Résultats agrégés par cohorte" />
        <EmptyState message="Données insuffisantes pour afficher les évaluations." />
      </AdminCard>
    </div>
  );
}
