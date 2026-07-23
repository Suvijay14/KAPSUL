import React from 'react';
import { useAdminTranslation, translateAgent } from '../i18n/useAdminTranslation.js';

const WEEKDAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const XS = [44, 168, 292, 416, 540, 664, 788];
const Y_BOTTOM = 185;
const SCALE = 162 / 700;
const yv = v => Y_BOTTOM - v * SCALE;

const SERIES = [
  { key: 'ia', seriesKey: 'ia', color: '#7C3AED', data: [480,520,445,612,680,290,120] },
  { key: 'conn', seriesKey: 'connexions', color: '#2563EB', data: [210,234,198,267,284,156,89] },
  { key: 'rev', seriesKey: 'revisions', color: '#16A34A', data: [95,110,88,134,142,65,28] },
  { key: 'docs', seriesKey: 'documents', color: '#F97316', data: [45,52,38,67,75,22,8] },
];

const pts = (data) => data.map((v, i) => `${XS[i]},${yv(v)}`).join(' ');
const areaPath = (data) => {
  const line = data.map((v, i) => `${XS[i]},${yv(v)}`).join(' L');
  return `M${XS[0]},${Y_BOTTOM} L${line} L${XS[6]},${Y_BOTTOM} Z`;
};

export const ActivityLineChart = () => {
  const { t } = useAdminTranslation();
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15, color: '#111827' }}>{t('dashboard.charts.activity.title')}</div>
          <div style={{ fontSize: 12, color: '#9CA3AF' }}>{t('dashboard.charts.activity.subtitleWeek')}</div>
        </div>
        <div style={{ display: 'flex', gap: 14 }}>
          {SERIES.map(s => (
            <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: s.color }} />
              <span style={{ fontSize: 11, color: '#6B7280', fontWeight: 500 }}>{t(`dashboard.charts.activity.series.${s.seriesKey}`)}</span>
            </div>
          ))}
        </div>
      </div>
      <svg width="100%" viewBox="0 0 800 210" preserveAspectRatio="none" style={{ display: 'block', height: 180 }}>
        {[0, 175, 350, 525, 700].map(v => (
          <g key={v}>
            <line x1="44" y1={yv(v)} x2="788" y2={yv(v)} stroke="#F1F5F9" strokeWidth="1" />
            <text x="36" y={yv(v) + 4} textAnchor="end" fontSize="9" fill="#CBD5E1">{v}</text>
          </g>
        ))}
        {WEEKDAY_KEYS.map((d, i) => (
          <text key={d} x={XS[i]} y="200" textAnchor="middle" fontSize="10" fill="#9CA3AF">{t(`dashboard.weekdays.${d}`)}</text>
        ))}
        <path d={areaPath(SERIES[0].data)} fill="#7C3AED" opacity="0.06" />
        {SERIES.map(s => (
          <polyline key={s.key} points={pts(s.data)}
            fill="none" stroke={s.color} strokeWidth={s.key === 'ia' ? 2.5 : 1.8}
            strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {SERIES[0].data.map((v, i) => (
          <circle key={i} cx={XS[i]} cy={yv(v)} r={i === 4 ? 5 : 3.5}
            fill="#fff" stroke="#7C3AED" strokeWidth="2" />
        ))}
        <text x={XS[4]} y={yv(680) - 10} textAnchor="middle" fontSize="10" fontWeight="700" fill="#7C3AED">680</text>
      </svg>
    </div>
  );
};

const DONUT_SEGS = [
  { agent: 'Explication', pct: 38, color: '#2563EB' },
  { agent: 'Socratique', pct: 6, color: '#7C3AED' },
  { agent: 'Entraînement', pct: 24, color: '#F97316' },
  { agent: 'Vérification', pct: 14, color: '#16A34A' },
  { agent: 'Révision', pct: 18, color: '#6D28D9' },
];

const buildConic = (segs) => {
  let cursor = 0;
  return segs.map(s => {
    const from = cursor;
    cursor += s.pct;
    return `${s.color} ${from}% ${cursor}%`;
  }).join(', ');
};

export const DonutChart = () => {
  const { t } = useAdminTranslation();
  return (
    <div>
      <div style={{ fontWeight: 700, fontSize: 15, color: '#111827', marginBottom: 4 }}>{t('dashboard.charts.agentsDonut.title')}</div>
      <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 16 }}>{t('dashboard.charts.agentsDonut.subtitleWeek')}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <div style={{
            width: 120, height: 120, borderRadius: '50%',
            background: `conic-gradient(${buildConic(DONUT_SEGS)})`,
          }} />
          <div style={{
            position: 'absolute', top: '50%', left: '50%',
            transform: 'translate(-50%,-50%)',
            width: 70, height: 70, borderRadius: '50%',
            background: '#fff', display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 2px 8px rgba(0,0,0,.06)',
          }}>
            <div style={{ fontWeight: 800, fontSize: 15, color: '#111827', letterSpacing: '-0.02em' }}>12.5k</div>
            <div style={{ fontSize: 9, color: '#9CA3AF', fontWeight: 500 }}>{t('common.sessions')}</div>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          {DONUT_SEGS.map(s => (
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

const FUNNEL_STEP_KEYS = ['courseImported', 'reading', 'aiInteraction', 'documentCreated', 'revision', 'evalSuccess'];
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
  return (
    <div>
      <div style={{ fontWeight: 700, fontSize: 15, color: '#111827', marginBottom: 4 }}>{t('dashboard.charts.funnel.title')}</div>
      <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 16 }}>{t('dashboard.charts.funnel.subtitleDropoff')}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {FUNNEL_DATA.map((s, i) => (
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
            {i < FUNNEL_DATA.length - 1 && (
              <div style={{ fontSize: 10, color: '#DC2626', marginTop: 1, textAlign: 'right' }}>
                {FUNNEL_DATA[i + 1] ? `−${s.pct - FUNNEL_DATA[i + 1].pct}%` : ''}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
