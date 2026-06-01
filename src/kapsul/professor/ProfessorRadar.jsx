import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { Card, Pill, Button } from '../primitives.jsx';

const TOPICS = ['Charge cog.', 'Mémoire trav.', 'Attention', 'Apprentissage', 'Motivation'];
const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven'];

function HeatCell({ v, k, isV2 }) {
  const intensity = v / 10;
  return (
    <div style={{
      flex: 1, aspectRatio: '1', borderRadius: 4,
      background: isV2
        ? `rgba(124,58,237,${0.08 + intensity * 0.5})`
        : `rgba(37,99,235,${0.06 + intensity * 0.45})`,
      border: `1px solid ${k.border}`,
    }} />
  );
}

export function ProfessorRadar() {
  const { version, t } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';

  const heatData = TOPICS.map(() => DAYS.map(() => Math.floor(Math.random() * 10)));

  return (
    <div data-screen-label="Radar" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px',
      background: isV2 ? k.bg : '#fafafa',
      fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <h1 style={{ margin: '0 0 24px', fontSize: isV2 ? 28 : 24, fontWeight: 700 }}>{t.radar}</h1>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
          <Card k={k} isV2={isV2}>
            <div className="kp-eyebrow" style={{ marginBottom: 12 }}>Compétences · Classe L3</div>
            <svg viewBox="0 0 200 200" width="100%" style={{ maxHeight: 220 }}>
              <polygon points="100,20 170,70 150,150 50,150 30,70" fill={isV2 ? k.primarySoft : '#eff6ff'} stroke={k.primary} strokeWidth="1.5" opacity="0.5" />
              <polygon points="100,40 150,75 135,130 65,130 50,75" fill={k.primary} opacity="0.2" stroke={k.primary} strokeWidth="2" />
              {['Mém.', 'Comp.', 'Appl.', 'Anal.', 'Synth.'].map((label, i) => {
                const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
                const x = 100 + Math.cos(angle) * 85;
                const y = 100 + Math.sin(angle) * 85;
                return <text key={label} x={x} y={y} textAnchor="middle" fontSize="9" fill={k.textMuted}>{label}</text>;
              })}
            </svg>
          </Card>

          <Card k={k} isV2={isV2}>
            <div className="kp-eyebrow" style={{ marginBottom: 12 }}>Heatmap FAQ · 7 jours</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {TOPICS.map((topic, ti) => (
                <div key={topic} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 90, fontSize: 10, color: k.textMuted, flexShrink: 0 }}>{topic}</span>
                  <div style={{ display: 'flex', gap: 3, flex: 1 }}>
                    {heatData[ti].map((v, di) => (
                      <HeatCell key={di} v={v} k={k} isV2={isV2} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <Card k={k} isV2={isV2}>
          <div className="kp-eyebrow" style={{ marginBottom: 12 }}>Risque de décrochage</div>
          {[
            { name: 'Lucas M.', risk: 'Élevé', notion: 'Charge extrinsèque', last: '3j' },
            { name: 'Emma R.', risk: 'Moyen', notion: 'Seuil rentabilité', last: '5j' },
          ].map((s) => (
            <div key={s.name} style={{
              display: 'flex', alignItems: 'center', gap: 16, padding: '12px 0',
              borderTop: `1px solid ${k.border}`,
            }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>{s.name}</div>
                <div style={{ fontSize: 12, color: k.textMuted }}>{s.notion} · Inactif {s.last}</div>
              </div>
              <Pill tone={s.risk === 'Élevé' ? 'red' : 'orange'} k={k} isV2={isV2}>{s.risk}</Pill>
              <Button variant="secondary" size="sm" k={k} isV2={isV2}>Contacter</Button>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
