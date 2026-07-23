import { useCallback, useEffect, useState } from 'react';
import {
  fetchActivitySeries, fetchAgentDistribution, fetchFunnel,
} from '../../analytics-api.js';
import { useAuth } from '../../../auth/AuthContext.jsx';
import { useAdminShell } from '../AdminShellContext.jsx';
import { AdminFetchErrorBanner, normalizeFetchError } from '../AdminFetchErrorBanner.jsx';
import { AdminCard, EmptyState, AGENT_COLORS } from '../adminPrimitives.jsx';
import { useAdminTranslation, adminLocaleFor } from '../../i18n/useAdminTranslation.js';

const SERIES_KEYS = ['ia', 'connexions', 'revisions', 'documents'];
const SERIES_COLORS = {
  ia: '#7C3AED',
  connexions: '#2563EB',
  revisions: '#16A34A',
  documents: '#F97316',
};

function mapActivityApiToSeries(apiSeries, locale, t) {
  if (!apiSeries?.length) return null;
  const labels = apiSeries.map((row) => {
    const d = new Date(row.date);
    return Number.isNaN(d.getTime()) ? row.date : d.toLocaleDateString(locale, { weekday: 'short' });
  });
  const series = SERIES_KEYS.map((key) => ({
    key,
    label: t(`dashboard.charts.activity.series.${key}`),
    color: SERIES_COLORS[key],
    data: apiSeries.map((row) => row[key] || 0),
  }));
  return { series, days: labels };
}

const Y_BOTTOM = 185;

function buildConic(segs) {
  let cursor = 0;
  return segs.map((s) => {
    const from = cursor;
    cursor += s.pct;
    return `${s.color} ${from}% ${cursor}%`;
  }).join(', ');
}

function ActivityLineChart({ series, days, t }) {
  if (!series?.length) {
    return <EmptyState message={t('common.noData')} />;
  }

  const xs = series[0]?.data?.map((_, i) => 44 + i * ((800 - 44 - 12) / Math.max(series[0].data.length - 1, 1))) || [];
  const maxVal = Math.max(...series.flatMap((s) => s.data || []), 1);
  const scale = 162 / maxVal;
  const yScale = (v) => Y_BOTTOM - v * scale;
  const pts = (data) => data.map((v, i) => `${xs[i]},${yScale(v)}`).join(' ');

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15, color: '#111827' }}>{t('dashboard.charts.activity.title')}</div>
          <div style={{ fontSize: 12, color: '#9CA3AF' }}>{t('dashboard.charts.activity.subtitle')}</div>
        </div>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          {series.map((s) => (
            <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: s.color }} />
              <span style={{ fontSize: 11, color: '#6B7280', fontWeight: 500 }}>{s.label}</span>
            </div>
          ))}
        </div>
      </div>
      <svg width="100%" viewBox="0 0 800 210" preserveAspectRatio="none" style={{ display: 'block', height: 180 }}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const v = Math.round(maxVal * f);
          return (
            <g key={f}>
              <line x1="44" y1={yScale(v)} x2="788" y2={yScale(v)} stroke="#F1F5F9" strokeWidth="1" />
              <text x="36" y={yScale(v) + 4} textAnchor="end" fontSize="9" fill="#CBD5E1">{v}</text>
            </g>
          );
        })}
        {days.map((d, i) => (
          <text key={d + i} x={xs[i] || 44} y="200" textAnchor="middle" fontSize="10" fill="#9CA3AF">{d}</text>
        ))}
        {series.map((s) => (
          <polyline
            key={s.key}
            points={pts(s.data)}
            fill="none"
            stroke={s.color}
            strokeWidth={s.key === 'total' ? 2.5 : 1.8}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
      </svg>
    </div>
  );
}

function DonutChart({ segments, total, t, locale }) {
  if (!segments?.length) {
    return <EmptyState message={t('common.noData')} />;
  }

  const totalLabel = total != null ? Number(total).toLocaleString(locale) : '—';

  return (
    <div>
      <div style={{ fontWeight: 700, fontSize: 15, color: '#111827', marginBottom: 4 }}>{t('dashboard.charts.agentsDonut.title')}</div>
      <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 16 }}>{t('dashboard.charts.agentsDonut.subtitle')}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <div style={{
            width: 120, height: 120, borderRadius: '50%',
            background: `conic-gradient(${buildConic(segments)})`,
          }}
          />
          <div style={{
            position: 'absolute', top: '50%', left: '50%',
            transform: 'translate(-50%,-50%)',
            width: 70, height: 70, borderRadius: '50%',
            background: '#fff', display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 2px 8px rgba(0,0,0,.06)',
          }}
          >
            <div style={{ fontWeight: 800, fontSize: 15, color: '#111827', letterSpacing: '-0.02em' }}>{totalLabel}</div>
            <div style={{ fontSize: 9, color: '#9CA3AF', fontWeight: 500 }}>{t('common.sessions')}</div>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          {segments.map((s) => (
            <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: s.color, flexShrink: 0 }} />
              <span style={{ fontSize: 12, color: '#374151', flex: 1 }}>{s.label}</span>
              <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{s.pct}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function FunnelChart({ steps, t }) {
  if (!steps?.length) {
    return <EmptyState message={t('common.noData')} />;
  }

  const maxN = Math.max(...steps.map((s) => s.count ?? s.n ?? 0), 1);

  return (
    <div>
      <div style={{ fontWeight: 700, fontSize: 15, color: '#111827', marginBottom: 4 }}>{t('dashboard.charts.funnel.title')}</div>
      <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 16 }}>{t('dashboard.charts.funnel.subtitle')}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {steps.map((s, i) => {
          const count = s.count ?? s.n ?? 0;
          const pct = Math.round(((count) / maxN) * 100);
          const nextCount = steps[i + 1] ? (steps[i + 1].count ?? steps[i + 1].n ?? 0) : null;
          const nextPct = nextCount != null ? Math.round((nextCount / maxN) * 100) : null;
          return (
            <div key={s.label}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                <span style={{ fontSize: 12, color: '#374151' }}>{s.label}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{count || '—'}</span>
              </div>
              <div style={{ height: 7, borderRadius: 3, background: '#F1F5F9' }}>
                <div style={{
                  height: '100%', width: `${pct}%`, borderRadius: 3,
                  background: s.color || '#2563EB', transition: 'width 600ms ease',
                }}
                />
              </div>
              {nextPct != null && pct > nextPct && (
                <div style={{ fontSize: 10, color: '#B45309', marginTop: 1, textAlign: 'right' }}>
                  −{pct - nextPct}%
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ActivityCharts() {
  const { period } = useAdminShell();
  const { token } = useAuth();
  const { t, lang } = useAdminTranslation();
  const locale = adminLocaleFor(lang);
  const [seriesData, setSeriesData] = useState(null);
  const [donutData, setDonutData] = useState(null);
  const [funnelData, setFunnelData] = useState(null);
  const [days, setDays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      fetchActivitySeries(period),
      fetchAgentDistribution(period),
      fetchFunnel(period),
    ]).then(([activity, agents, funnel]) => {
      if (cancelled) return;
      const mapped = mapActivityApiToSeries(activity?.series, locale, t);
      setSeriesData(mapped?.series || null);
      setDays(mapped?.days || []);
      if (agents?.segments?.length && agents.total > 0) {
        setDonutData({
          segments: agents.segments.map((s) => ({
            label: s.mode,
            pct: s.pct,
            color: AGENT_COLORS[s.mode] || '#94A3B8',
          })),
          total: agents.total,
        });
      } else {
        setDonutData(null);
      }
      setFunnelData(funnel?.steps?.length ? funnel.steps : null);
      setLoading(false);
    }).catch((err) => {
      if (!cancelled) {
        setSeriesData(null);
        setDonutData(null);
        setFunnelData(null);
        setError(normalizeFetchError(err));
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [period, locale, t]);

  useEffect(() => {
    const cancel = load();
    return cancel;
  }, [load, token, reloadKey]);

  if (loading) {
    return <EmptyState message={t('common.loadingCharts')} />;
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
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 260px 260px', gap: 16 }}>
      <AdminCard><ActivityLineChart series={seriesData} days={days} t={t} /></AdminCard>
      <AdminCard><DonutChart segments={donutData?.segments} total={donutData?.total} t={t} locale={locale} /></AdminCard>
      <AdminCard><FunnelChart steps={funnelData} t={t} /></AdminCard>
    </div>
  );
}

export { buildConic };
