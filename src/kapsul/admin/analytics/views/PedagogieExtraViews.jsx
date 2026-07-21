import { useEffect, useState } from 'react';
import { fetchReferentielMesure, fetchTechnicalFile } from '../../analytics-api.js';
import { fetchKPIs } from '../../analytics-api.js';
import {
  AdminBadge, AdminCard, EmptyState, GhostBtn, PrimaryBtn, SectionHeader,
} from '../adminPrimitives.jsx';
import { PageKPI } from '../shared/PageKPI.jsx';

const DOC2_DIMENSIONS = [
  { id: 1, name: 'Niveau initial', measurable: false },
  { id: 2, name: 'Progression', measurable: true },
  { id: 3, name: 'Maîtrise', measurable: true },
  { id: 4, name: 'Rétention', measurable: true },
  { id: 5, name: 'Transfert', measurable: false },
  { id: 6, name: 'Réponse à l\'aide', measurable: false },
  { id: 7, name: 'Charge cognitive', measurable: true },
  { id: 8, name: 'Métacognition', measurable: false },
  { id: 9, name: 'Autorégulation', measurable: false },
  { id: 10, name: 'Utilisation du feedback', measurable: false },
  { id: 11, name: 'Recherche d\'aide', measurable: true },
];

function exportCsv(rows, filename) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const lines = [headers.join(';'), ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(';'))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function AuditPedagogiqueView() {
  const [content, setContent] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchTechnicalFile().then((res) => {
      if (!cancelled) {
        setContent(res?.content || res?.markdown || null);
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <AdminCard>
        <SectionHeader
          title="Audit pédagogique — Fiche technique"
          subtitle="Formules, limites connues et seuils §7.3 (AI Act Table 25)"
        />
        {loading && <EmptyState message="Chargement…" />}
        {!loading && !content && (
          <EmptyState message="Données insuffisantes — la fiche technique n'est pas encore disponible via l'API." />
        )}
        {!loading && content && (
          <pre style={{
            whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13,
            color: '#374151', lineHeight: 1.65, margin: 0,
            background: '#F8FAFC', padding: 16, borderRadius: 12, border: '1px solid #F1F5F9',
          }}
          >
            {content}
          </pre>
        )}
      </AdminCard>
    </div>
  );
}

export function ReferentielMesureView() {
  const [apiDims, setApiDims] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchReferentielMesure().then((res) => {
      if (!cancelled) {
        setApiDims(res?.dimensions || null);
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, []);

  const dimensions = apiDims || DOC2_DIMENSIONS;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: 'Dimensions Doc 2', value: 11, icon: 'scale', iconBg: '#EFF6FF', iconColor: '#2563EB' },
        {
          label: 'Mesurables (pilot)',
          value: dimensions.filter((d) => d.measurable || d.status === 'measurable').length,
          icon: 'check',
          iconBg: '#F0FDF4',
          iconColor: '#16A34A',
        },
        {
          label: 'Non déployées',
          value: dimensions.filter((d) => !(d.measurable || d.status === 'measurable')).length,
          icon: 'clock',
          iconBg: '#FFFBEB',
          iconColor: '#B45309',
        },
      ]} />

      <AdminCard>
        <SectionHeader title="Référentiel de mesure — 11 dimensions" subtitle="Doc 2 §3 — statut de mesurabilité" />
        {loading && !apiDims && <EmptyState message="Chargement…" />}
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
              {['#', 'Dimension', 'Statut', 'Notes'].map((h) => (
                <th key={h} style={{
                  padding: '8px 12px', textAlign: 'left', fontSize: 11, fontWeight: 700,
                  color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.07em',
                }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dimensions.map((d, i) => {
              const measurable = d.measurable || d.status === 'measurable';
              return (
                <tr key={d.id || i} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
                  <td style={{ padding: '12px', color: '#9CA3AF', fontWeight: 600 }}>{d.id ?? i + 1}</td>
                  <td style={{ padding: '12px', fontWeight: 600, color: '#111827' }}>{d.name || d.label}</td>
                  <td style={{ padding: '12px' }}>
                    <AdminBadge
                      color={measurable ? '#16A34A' : '#B45309'}
                      bg={measurable ? '#F0FDF4' : '#FFFBEB'}
                      border={measurable ? '#BBF7D0' : '#FDE68A'}
                      dot
                    >
                      {measurable ? 'Mesurable' : 'Non déployée'}
                    </AdminBadge>
                  </td>
                  <td style={{ padding: '12px', color: '#6B7280', fontSize: 12 }}>{d.notes || d.description || '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </AdminCard>
    </div>
  );
}

export function ExportCenterView() {
  const [kpis, setKpis] = useState(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    fetchKPIs().then(setKpis);
  }, []);

  const handleExport = () => {
    setExporting(true);
    const rows = kpis ? [kpis] : [];
    if (rows.length) {
      exportCsv(rows, `kapsul-export-${new Date().toISOString().slice(0, 10)}.csv`);
    }
    setExporting(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <AdminCard>
        <SectionHeader
          title="Centre d'export"
          subtitle="Exporter les données agrégées disponibles"
          action={(
            <PrimaryBtn icon="download" onClick={handleExport} disabled={!kpis || exporting}>
              Exporter CSV
            </PrimaryBtn>
          )}
        />
        {!kpis ? (
          <EmptyState message="Données insuffisantes pour l'export." />
        ) : (
          <div style={{ fontSize: 13, color: '#6B7280', lineHeight: 1.6 }}>
            L&apos;export inclut les indicateurs agrégés actuellement disponibles via l&apos;API analytics
            (sessions, messages, adoption, documents indexés).
          </div>
        )}
      </AdminCard>
    </div>
  );
}
