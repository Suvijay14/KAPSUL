import React, { useMemo } from 'react';
import { DemoDataBadge, AdminEmptyCard } from '../design/primitives.jsx';
import { useAdminTranslation, translateAgent } from '../i18n/useAdminTranslation.js';
import { useAdminShell } from '../analytics/AdminShellContext.jsx';
import { useAdminDemoMode } from '../AdminDemoModeContext.jsx';
import { useAdminWeeklyActivity, useAdminModeDistribution, useAdminFunnel } from '../hooks/useAdminData.js';

const Y_BOTTOM = 185;
const CHART_HEIGHT = 162;

const pts = (data, xs, yScale) => data.map((v, i) => `${xs[i]},${Y_BOTTOM - v * yScale}`).join(' ');
const areaPath = (data, xs, yScale) => {
  const line = data.map((v, i) => `${xs[i]},${Y_BOTTOM - v * yScale}`).join(' L');
  return `M${xs[0]},${Y_BOTTOM} L${line} L${xs[xs.length - 1]},${Y_BOTTOM} Z`;
};

function buildXPositions(count) {
  if (count <= 1) return [416];
  const start = 44;
  const end = 788;
  const step = (end - start) / (count - 1);
  return Array.from({ length: count }, (_, i) => start + step * i);
}

function buildYScale(maxValue) {
  const safeMax = Math.max(maxValue, 1);
  const magnitude = 10 ** Math.floor(Math.log10(safeMax));
  const rounded = Math.ceil(safeMax / magnitude) * magnitude;
  return { max: rounded, scale: CHART_HEIGHT / rounded };
}

function buildYTicks(max) {
  const step = max / 4;
  return [0, step, step * 2, step * 3, max].map((v) => Math.round(v));
}

const buildConic = (segs) => {
  let cursor = 0;
  return segs.map((s) => {
    const from = cursor;
    cursor += s.pct;
    return `${s.color} ${from}% ${cursor}%`;
  }).join(', ');
};

export const ActivityLineChart = () => {
  const { t } = useAdminTranslation();
  const { period } = useAdminShell();
  const { demoMode } = useAdminDemoMode();
  const { data, isDemo, isEmpty } = useAdminWeeklyActivity(period);

  if (!demoMode && isEmpty) {
    return <AdminEmptyCard icon="activity" message={t('emptyStates.activityChart')} />;
  }

  const dayKeys = data.dayKeys;
  const series = data.series;
  const xs = useMemo(() => buildXPositions(dayKeys.length), [dayKeys.length]);

  const { max, scale: yScale } = useMemo(() => {
    const peak = series.reduce(
      (acc, s) => Math.max(acc, ...s.data),
      0,
    );
    return buildYScale(peak);
  }, [series]);

  const yTicks = useMemo(() => buildYTicks(max), [max]);
  const highlightIndex = useMemo(() => {
    const iaSeries = series.find((s) => s.key === 'ia')?.data || [];
    let best = 0;
    iaSeries.forEach((v, i) => { if (v > (iaSeries[best] || 0)) best = i; });
    return best;
  }, [series]);
  const highlightValue = series.find((s) => s.key === 'ia')?.data[highlightIndex];

  return (
    <div style={{ position: 'relative' }}>
      {isDemo && <DemoDataBadge />}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15, color: '#111827' }}>{t('dashboard.charts.activity.title')}</div>
          <div style={{ fontSize: 12, color: '#9CA3AF' }}>{t('dashboard.charts.activity.subtitleWeek')}</div>
        </div>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {series.map((s) => (
            <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: s.color }} />
              <span style={{ fontSize: 11, color: '#6B7280', fontWeight: 500 }}>{t(`dashboard.charts.activity.series.${s.seriesKey}`)}</span>
            </div>
          ))}
        </div>
      </div>
      <svg width="100%" viewBox="0 0 800 210" preserveAspectRatio="none" style={{ display: 'block', height: 180 }}>
        {yTicks.map((v) => (
          <g key={v}>
            <line x1="44" y1={Y_BOTTOM - v * yScale} x2="788" y2={Y_BOTTOM - v * yScale} stroke="#F1F5F9" strokeWidth="1" />
            <text x="36" y={Y_BOTTOM - v * yScale + 4} textAnchor="end" fontSize="9" fill="#CBD5E1">{v}</text>
          </g>
        ))}
        {dayKeys.map((d, i) => (
          <text key={`${d}-${i}`} x={xs[i]} y="200" textAnchor="middle" fontSize="10" fill="#9CA3AF">{t(`dashboard.weekdays.${d}`)}</text>
        ))}
        <path d={areaPath(series[0].data, xs, yScale)} fill="#7C3AED" opacity="0.06" />
        {series.map((s) => (
          <polyline key={s.key} points={pts(s.data, xs, yScale)}
            fill="none" stroke={s.color} strokeWidth={s.key === 'ia' ? 2.5 : 1.8}
            strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {series[0].data.map((v, i) => (
          <circle key={i} cx={xs[i]} cy={Y_BOTTOM - v * yScale} r={i === highlightIndex ? 5 : 3.5}
            fill="#fff" stroke="#7C3AED" strokeWidth="2" />
        ))}
        {highlightValue > 0 && (
          <text x={xs[highlightIndex]} y={Y_BOTTOM - highlightValue * yScale - 10} textAnchor="middle" fontSize="10" fontWeight="700" fill="#7C3AED">
            {highlightValue}
          </text>
        )}
      </svg>
    </div>
  );
};

export const DonutChart = () => {
  const { t } = useAdminTranslation();
  const { period } = useAdminShell();
  const { demoMode } = useAdminDemoMode();
  const { data, isDemo, isEmpty } = useAdminModeDistribution(period);

  if (!demoMode && isEmpty) {
    return <AdminEmptyCard icon="pie-chart" message={t('emptyStates.donutChart')} />;
  }

  const segments = data.segments;

  return (
    <div style={{ position: 'relative' }}>
      {isDemo && <DemoDataBadge />}
      <div style={{ fontWeight: 700, fontSize: 15, color: '#111827', marginBottom: 4 }}>{t('dashboard.charts.agentsDonut.title')}</div>
      <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 16 }}>{t('dashboard.charts.agentsDonut.subtitleWeek')}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <div style={{
            width: 120, height: 120, borderRadius: '50%',
            background: `conic-gradient(${buildConic(segments)})`,
          }} />
          <div style={{
            position: 'absolute', top: '50%', left: '50%',
            transform: 'translate(-50%,-50%)',
            width: 70, height: 70, borderRadius: '50%',
            background: '#fff', display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 2px 8px rgba(0,0,0,.06)',
          }}>
            <div style={{ fontWeight: 800, fontSize: 15, color: '#111827', letterSpacing: '-0.02em' }}>{data.totalLabel}</div>
            <div style={{ fontSize: 9, color: '#9CA3AF', fontWeight: 500 }}>{t('common.interactions')}</div>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          {segments.map((s) => (
            <div key={s.agent} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: s.color, flexShrink: 0 }} />
              <span style={{ fontSize: 12, color: '#374151', flex: 1 }}>{translateAgent(t, s.agent)}</span>
              <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{s.pct}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const FUNNEL_DATA = [
  { stepKey: 'courseImported', n: 284, pct: 100, color: '#1D4ED8' },
  { stepKey: 'reading', n: 261, pct: 92, color: '#2563EB' },
  { stepKey: 'aiInteraction', n: 218, pct: 77, color: '#0891B2' },
  { stepKey: 'documentCreated', n: 156, pct: 55, color: '#16A34A' },
  { stepKey: 'revision', n: 98, pct: 35, color: '#F97316' },
  { stepKey: 'evalSuccess', n: 61, pct: 21, color: '#6D28D9' },
];

export const FunnelChart = () => {
  const { t } = useAdminTranslation();
  const { period } = useAdminShell();
  const { demoMode } = useAdminDemoMode();
  const { data, isDemo, isEmpty } = useAdminFunnel(period);
  const funnelData = demoMode ? FUNNEL_DATA : (data || []);

  if (!demoMode && isEmpty) {
    return <AdminEmptyCard icon="layers" message={t('emptyStates.funnelChart')} />;
  }

  return (
    <div style={{ position: 'relative' }}>
      {isDemo && <DemoDataBadge />}
      <div style={{ fontWeight: 700, fontSize: 15, color: '#111827', marginBottom: 4 }}>{t('dashboard.charts.funnel.title')}</div>
      <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 16 }}>{t('dashboard.charts.funnel.subtitleDropoff')}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {funnelData.map((s, i) => (
          <div key={s.stepKey}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
              <span style={{ fontSize: 12, color: '#374151' }}>{t(`dashboard.funnelSteps.${s.stepKey}`)}</span>
              <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{s.n}</span>
            </div>
            <div style={{ height: 7, borderRadius: 3, background: '#F1F5F9' }}>
              <div style={{
                height: '100%', width: `${s.pct}%`, borderRadius: 3,
                background: s.color, transition: 'width 600ms ease',
              }} />
            </div>
            {i < funnelData.length - 1 && funnelData[i + 1] && (
              <div style={{ fontSize: 10, color: '#DC2626', marginTop: 1, textAlign: 'right' }}>
                {`−${s.pct - funnelData[i + 1].pct}%`}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
