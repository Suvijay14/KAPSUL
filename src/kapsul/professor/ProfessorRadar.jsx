import { KapsulIcons as Icons } from '../icons.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { Card, Pill, Button } from '../primitives.jsx';
import { ProfessorHeader } from './ProfessorHeader.jsx';
import {
  RADAR_SKILLS, RADAR_VALUES, RADAR_HEAT_TOPICS, RADAR_DROPOUT,
} from './professor-data.js';

const HEAT_DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

function heatOpacity(r, c) {
  const v = (r * 3 + c * 2) % 6;
  return 0.08 + (v / 6) * 0.7;
}

function RadarChart({ k, isV2 }) {
  if (!RADAR_SKILLS.length) {
    return (
      <p style={{ margin: '24px 0', fontSize: 13, color: k.textMuted, textAlign: 'center' }}>
        Aucune donnée pour l&apos;instant
      </p>
    );
  }
  const cx = 160;
  const cy = 140;
  const n = RADAR_SKILLS.length;

  const point = (i, r) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    return `${cx + Math.cos(a) * r},${cy + Math.sin(a) * r}`;
  };

  const dataPoints = RADAR_VALUES.map((v, i) => point(i, v * 0.85)).join(' ');

  return (
    <svg viewBox="0 0 320 280" style={{ width: '100%', height: 'auto' }} aria-hidden>
      {[120, 90, 60, 30].map((r) => (
        <polygon
          key={r}
          points={Array.from({ length: n }).map((_, j) => point(j, r)).join(' ')}
          fill="none"
          stroke={k.border}
          strokeWidth="1"
        />
      ))}
      <polygon
        points={dataPoints}
        fill={isV2 ? 'rgba(124,58,237,0.15)' : 'rgba(37,99,235,0.15)'}
        stroke={k.primary}
        strokeWidth="2"
      />
      {RADAR_SKILLS.map((label, i) => {
        const a = (Math.PI * 2 * i) / n - Math.PI / 2;
        return (
          <text
            key={label}
            x={cx + Math.cos(a) * 140}
            y={cy + Math.sin(a) * 140}
            fontSize="11"
            fill={k.textMuted}
            fontWeight="600"
            textAnchor="middle"
            dominantBaseline="middle"
            fontFamily="Inter, system-ui, sans-serif"
          >
            {label}
          </text>
        );
      })}
    </svg>
  );
}

function DropoutBar({ pct, k }) {
  const color = pct > 70 ? '#ef4444' : pct > 50 ? '#f97316' : '#f59e0b';
  return (
    <div style={{ flex: 2, height: 6, borderRadius: 3, background: k.border, overflow: 'hidden' }}>
      <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 3 }} />
    </div>
  );
}

export function ProfessorRadar() {
  const { version, lang, t } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';

  const bgStyle = isV2
    ? { background: k.bg }
    : {
      background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, var(--kp-off-white, #fefefe)',
    };

  return (
    <div data-screen-label="02 Radar de classe" style={{
      flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, fontFamily: k.fontUI, color: k.text,
    }}>
      <ProfessorHeader title={t.radar} />
      <div className="kp-hub-pad" style={{ flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle }}>
        <div style={{ maxWidth: 1100, margin: '0 auto' }}>
          <h1 style={{ margin: '0 0 4px', fontWeight: 800, fontSize: 28, letterSpacing: '-0.02em' }}>
            {t.radar}
          </h1>
          <p style={{ margin: '0 0 24px', color: k.textMuted, fontSize: 14 }}>
            {fr
              ? 'Signaux collectifs — données en cours d\'accumulation'
              : 'Collective signals — data accumulating'}
          </p>

          <div className="kp-prof-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <Card k={k} isV2={isV2}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                  {fr ? 'Compétences couvertes' : 'Skills covered'}
                </h3>
                <Pill tone="blue" dot k={k} isV2={isV2}>RNCP auto-mappé</Pill>
              </div>
              <RadarChart k={k} isV2={isV2} />
            </Card>

            <Card k={k} isV2={isV2}>
              <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 700 }}>
                {fr ? 'Questions fréquentes (heatmap)' : 'Frequent questions (heatmap)'}
              </h3>
              {RADAR_HEAT_TOPICS.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: k.textMuted, textAlign: 'center', padding: '24px 0' }}>
                  {fr ? 'Aucune donnée pour l\'instant' : 'No data yet'}
                </p>
              ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '120px repeat(7, 1fr)', gap: 4, fontSize: 11 }}>
                <div />
                {HEAT_DAYS.map((d, i) => (
                  <div key={`${d}-${i}`} style={{ textAlign: 'center', color: k.textFaint, fontWeight: 600 }}>{d}</div>
                ))}
                {RADAR_HEAT_TOPICS.map((topic, r) => (
                  <div key={topic} style={{ display: 'contents' }}>
                    <div style={{
                      color: k.textMuted, fontWeight: 500, paddingRight: 8, textAlign: 'right',
                      display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
                    }}>
                      {topic}
                    </div>
                    {Array.from({ length: 7 }).map((_, c) => (
                      <div
                        key={c}
                        style={{
                          aspectRatio: '1', borderRadius: 4,
                          background: isV2
                            ? `rgba(124,58,237,${heatOpacity(r, c)})`
                            : `rgba(37,99,235,${heatOpacity(r, c)})`,
                          border: '1px solid rgba(255,255,255,0.5)',
                        }}
                      />
                    ))}
                  </div>
                ))}
              </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: k.textFaint, marginTop: 14 }}>
                {fr ? 'moins' : 'less'}
                {[0.08, 0.3, 0.6, 0.85].map((op) => (
                  <div
                    key={op}
                    style={{
                      width: 14, height: 14, borderRadius: 3,
                      background: isV2 ? `rgba(124,58,237,${op})` : `rgba(37,99,235,${op})`,
                    }}
                  />
                ))}
                {fr ? 'plus' : 'more'}
              </div>
            </Card>

            <Card k={k} isV2={isV2} style={{ gridColumn: 'span 2' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                  {fr ? 'Risque de décrochage' : 'Dropout risk'}
                </h3>
                <Pill tone="orange" dot k={k} isV2={isV2}>
                  {RADAR_DROPOUT.length} {fr ? 'alertes' : 'alerts'}
                </Pill>
              </div>
              {RADAR_DROPOUT.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: k.textMuted, textAlign: 'center', padding: '16px 0' }}>
                  {fr ? 'Aucune alerte pour l\'instant' : 'No alerts yet'}
                </p>
              ) : RADAR_DROPOUT.map((s, i) => (
                <div key={s.name} style={{
                  display: 'flex', alignItems: 'center', gap: 14, padding: '12px 0',
                  borderTop: i ? `1px solid ${k.border}` : 'none',
                }}>
                  <div style={{
                    width: 32, height: 32, borderRadius: '50%', background: k.textFaint,
                    color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontWeight: 700, fontSize: 11, flexShrink: 0,
                  }}>
                    {s.name.split(' ').map((p) => p[0]).join('')}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{s.name}</div>
                    <div style={{ fontSize: 12, color: k.textMuted }}>{s.note}</div>
                  </div>
                  <DropoutBar pct={s.risk} k={k} />
                  <div style={{
                    fontFamily: k.fontMono, fontSize: 13, fontWeight: 700,
                    color: s.risk > 70 ? k.danger : k.textMuted, width: 40, textAlign: 'right',
                  }}>
                    {s.risk}%
                  </div>
                  <Button variant="secondary" size="sm" k={k} isV2={isV2}>
                    {fr ? 'Contacter' : 'Contact'}
                  </Button>
                </div>
              ))}
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
