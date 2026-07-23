import React from 'react';


// ── Line chart ──────────────────────────────────────────────────────
// viewBox 0 0 800 200, margins: left=44, right=12, top=10, bottom=28
// 7 data points, x step = (800-44-12)/6 = 124
// Xs: 44, 168, 292, 416, 540, 664, 788
// Y scale: max=700 → height=162 (185 bottom, 23 top). scale = 162/700
// Y(v) = 185 - v*(162/700)

const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const XS = [44, 168, 292, 416, 540, 664, 788];
const Y_BOTTOM = 185, SCALE = 162 / 700;
const yv = v => Y_BOTTOM - v * SCALE;

const SERIES = [
  { key: 'ia',   label: 'Interactions IA', color: '#7C3AED', data: [480,520,445,612,680,290,120] },
  { key: 'conn', label: 'Connexions',       color: '#2563EB', data: [210,234,198,267,284,156,89]  },
  { key: 'rev',  label: 'Révisions',        color: '#16A34A', data: [95,110,88,134,142,65,28]    },
  { key: 'docs', label: 'Documents',        color: '#F97316', data: [45,52,38,67,75,22,8]        },
];

const pts = (data) => data.map((v, i) => `${XS[i]},${yv(v)}`).join(' ');
const areaPath = (data) => {
  const line = data.map((v, i) => `${XS[i]},${yv(v)}`).join(' L');
  return `M${XS[0]},${Y_BOTTOM} L${line} L${XS[6]},${Y_BOTTOM} Z`;
};

export const ActivityLineChart = () => (
  <div>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
      <div>
        <div style={{ fontWeight: 700, fontSize: 15, color: '#111827' }}>Activité hebdomadaire</div>
        <div style={{ fontSize: 12, color: '#9CA3AF' }}>Cette semaine · 7 jours</div>
      </div>
      <div style={{ display: 'flex', gap: 14 }}>
        {SERIES.map(s => (
          <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: s.color }} />
            <span style={{ fontSize: 11, color: '#6B7280', fontWeight: 500 }}>{s.label}</span>
          </div>
        ))}
      </div>
    </div>
    <svg width="100%" viewBox="0 0 800 210" preserveAspectRatio="none" style={{ display: 'block', height: 180 }}>
      {/* Grid lines */}
      {[0, 175, 350, 525, 700].map(v => (
        <g key={v}>
          <line x1="44" y1={yv(v)} x2="788" y2={yv(v)} stroke="#F1F5F9" strokeWidth="1" />
          <text x="36" y={yv(v) + 4} textAnchor="end" fontSize="9" fill="#CBD5E1">{v}</text>
        </g>
      ))}
      {/* X axis labels */}
      {DAYS.map((d, i) => (
        <text key={d} x={XS[i]} y="200" textAnchor="middle" fontSize="10" fill="#9CA3AF">{d}</text>
      ))}
      {/* Area fill for IA */}
      <path d={areaPath(SERIES[0].data)} fill="#7C3AED" opacity="0.06" />
      {/* Lines */}
      {SERIES.map(s => (
        <polyline key={s.key} points={pts(s.data)}
          fill="none" stroke={s.color} strokeWidth={s.key === 'ia' ? 2.5 : 1.8}
          strokeLinejoin="round" strokeLinecap="round" />
      ))}
      {/* Dots on IA series (highlighted) */}
      {SERIES[0].data.map((v, i) => (
        <circle key={i} cx={XS[i]} cy={yv(v)} r={i === 4 ? 5 : 3.5}
          fill="#fff" stroke="#7C3AED" strokeWidth="2" />
      ))}
      {/* Peak label */}
      <text x={XS[4]} y={yv(680) - 10} textAnchor="middle" fontSize="10" fontWeight="700" fill="#7C3AED">680</text>
    </svg>
  </div>
);

// ── Donut chart ──────────────────────────────────────────────────────
// conic-gradient approach: Expl 38%, Socr 6%, Entr 24%, Vérif 14%, Rév 18%
const DONUT_SEGS = [
  { label: 'Explication',  pct: 38, color: '#2563EB' },
  { label: 'Socratique',   pct: 6,  color: '#7C3AED' },
  { label: 'Entraînement', pct: 24, color: '#F97316' },
  { label: 'Vérification', pct: 14, color: '#16A34A' },
  { label: 'Révision',     pct: 18, color: '#6D28D9' },
];

const buildConic = (segs) => {
  let cursor = 0;
  return segs.map(s => {
    const from = cursor;
    cursor += s.pct;
    return `${s.color} ${from}% ${cursor}%`;
  }).join(', ');
};

export const DonutChart = () => (
  <div>
    <div style={{ fontWeight: 700, fontSize: 15, color: '#111827', marginBottom: 4 }}>Répartition agents IA</div>
    <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 16 }}>Toutes classes · cette semaine</div>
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
          <div style={{ fontSize: 9, color: '#9CA3AF', fontWeight: 500 }}>sessions</div>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        {DONUT_SEGS.map(s => (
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

// ── Learning funnel ──────────────────────────────────────────────────
const FUNNEL_STEPS = [
  { label: 'Cours importé',    n: 284, pct: 100, color: '#1D4ED8' },
  { label: 'Lecture',          n: 261, pct: 92,  color: '#2563EB' },
  { label: 'Interaction IA',   n: 218, pct: 77,  color: '#0891B2' },
  { label: 'Document créé',    n: 156, pct: 55,  color: '#16A34A' },
  { label: 'Révision',         n: 98,  pct: 35,  color: '#F97316' },
  { label: 'Évaluation réussie', n: 61, pct: 21, color: '#6D28D9' },
];

export const FunnelChart = () => (
  <div>
    <div style={{ fontWeight: 700, fontSize: 15, color: '#111827', marginBottom: 4 }}>Funnel d'apprentissage</div>
    <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 16 }}>Où décrochent les étudiants</div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {FUNNEL_STEPS.map((s, i) => (
        <div key={s.label}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
            <span style={{ fontSize: 12, color: '#374151' }}>{s.label}</span>
            <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{s.n}</span>
          </div>
          <div style={{ height: 7, borderRadius: 3, background: '#F1F5F9' }}>
            <div style={{
              height: '100%', width: `${s.pct}%`, borderRadius: 3,
              background: s.color, transition: 'width 600ms ease',
            }} />
          </div>
          {i < FUNNEL_STEPS.length - 1 && (
            <div style={{ fontSize: 10, color: '#DC2626', marginTop: 1, textAlign: 'right' }}>
              {FUNNEL_STEPS[i + 1] ? `−${s.pct - FUNNEL_STEPS[i + 1].pct}%` : ''}
            </div>
          )}
        </div>
      ))}
    </div>
  </div>
);
