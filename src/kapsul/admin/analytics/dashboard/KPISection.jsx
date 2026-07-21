import { useCallback, useEffect, useState } from 'react';
import { fetchKPIs } from '../../analytics-api.js';
import { useAuth } from '../../../auth/AuthContext.jsx';
import { useAdminShell } from '../AdminShellContext.jsx';
import { AdminFetchErrorBanner, normalizeFetchError } from '../AdminFetchErrorBanner.jsx';
import { AdminIcon, EmptyState } from '../adminPrimitives.jsx';

const KPI_DEFS = [
  { key: 'active_users', label: 'Utilisateurs actifs', deltaLabel: 'vs période précédente', icon: 'users', color: '#2563EB', bg: '#EFF6FF' },
  { key: 'engagement_rate', label: 'Taux d\'engagement', deltaLabel: 'vs période précédente', icon: 'activity', color: '#0891B2', bg: '#ECFEFF', pct: true },
  { key: 'avg_progression', label: 'Progression moyenne', deltaLabel: 'cohorte', icon: 'trending-up', color: '#16A34A', bg: '#F0FDF4', pct: true },
  { key: 'students_needing_support', label: 'Étudiants à accompagner', deltaLabel: 'cette période', icon: 'user-check', color: '#F97316', bg: '#FFF7ED', notMeasured: true },
  { key: 'ai_interactions', label: 'Interactions IA', deltaLabel: 'vs période précédente', icon: 'zap', color: '#7C3AED', bg: '#F5F3FF' },
  { key: 'docs_created', label: 'Documents créés', deltaLabel: 'vs période précédente', icon: 'file-text', color: '#6D28D9', bg: '#F5F3FF' },
];

function formatValue(metric, pct) {
  const v = metric?.value;
  if (v == null) return null;
  if (pct) return `${Math.round(Number(v) * 100)}%`;
  return Number(v).toLocaleString('fr-FR');
}

function formatDelta(metric) {
  const d = metric?.delta_vs_previous_period;
  if (d == null) return null;
  const n = Number(d);
  if (Number.isNaN(n)) return null;
  const up = n >= 0;
  return { text: `${up ? '+' : ''}${Math.abs(n) < 1 && Math.abs(n) > 0 ? n.toFixed(1) : Math.round(n)}`, up };
}

function displayMetricValue(metric, def) {
  const value = formatValue(metric, def.pct);
  if (value != null) return value;
  if (def.notMeasured && metric != null) return 'Non mesuré';
  return 'Données insuffisantes';
}

function KPICard({ def, metric }) {
  const [hov, setHov] = useState(false);
  const value = displayMetricValue(metric, def);
  const delta = formatDelta(metric);
  const isNotMeasured = def.notMeasured && metric != null && metric.value == null;

  return (
    <div
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background: '#fff', border: '1px solid #E5E7EB', borderRadius: 16, padding: 20,
        boxShadow: hov ? '0 8px 28px rgba(15,23,42,.08)' : '0 2px 8px rgba(15,23,42,.04)',
        transition: 'box-shadow 200ms, transform 200ms',
        transform: hov ? 'translateY(-1px)' : 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{
          width: 38, height: 38, borderRadius: 10,
          background: def.bg, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
        >
          <AdminIcon name={def.icon} size={18} color={def.color} />
        </div>
        {delta && (
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            fontSize: 11, fontWeight: 600, color: delta.up ? '#16A34A' : '#B45309',
            background: delta.up ? '#F0FDF4' : '#FFFBEB',
            padding: '3px 7px', borderRadius: 9999,
          }}
          >
            <AdminIcon name={delta.up ? 'trending-up' : 'trending-down'} size={11} color={delta.up ? '#16A34A' : '#B45309'} />
            {delta.text}
          </div>
        )}
      </div>
      <div style={{
        fontWeight: 800,
        fontSize: isNotMeasured ? 18 : 28,
        color: isNotMeasured ? '#6B7280' : '#111827',
        letterSpacing: '-0.03em', lineHeight: 1, marginBottom: 4,
      }}
      >
        {value}
      </div>
      <div style={{ fontSize: 13, color: '#6B7280', fontWeight: 500 }}>{def.label}</div>
      <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>{def.deltaLabel}</div>
    </div>
  );
}

export function KPISection() {
  const { period } = useAdminShell();
  const { token } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchKPIs(period)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setData(null);
          setError(normalizeFetchError(err));
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [period]);

  useEffect(() => {
    const cancel = load();
    return cancel;
  }, [load, token, reloadKey]);

  if (loading) {
    return <EmptyState message="Chargement des indicateurs…" />;
  }

  if (error) {
    return (
      <AdminFetchErrorBanner
        error={error}
        onRetry={() => setReloadKey((k) => k + 1)}
      />
    );
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 14 }}>
      {KPI_DEFS.map((def) => (
        <KPICard key={def.key} def={def} metric={data?.[def.key]} />
      ))}
    </div>
  );
}
