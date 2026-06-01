import { KapsulIcons as Icons } from '../icons.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { Card, Pill, Button, ProgressBar } from '../primitives.jsx';

const TOPICS = ['Charge cog.', 'Mémoire trav.', 'Attention', 'Apprentissage', 'Motivation'];
const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven'];
const HEAT = [
  [8, 6, 9, 7, 5], [5, 7, 8, 6, 4], [9, 8, 7, 9, 6],
  [4, 5, 6, 7, 8], [6, 7, 5, 8, 9],
];

function HeatCell({ v, k, isV2 }) {
  const intensity = v / 10;
  return (
    <div style={{
      flex: 1, aspectRatio: '1', borderRadius: 4,
      background: isV2 ? `rgba(124,58,237,${0.08 + intensity * 0.5})` : `rgba(37,99,235,${0.06 + intensity * 0.45})`,
      border: `1px solid ${k.border}`,
    }} />
  );
}

export function ProfessorRadar() {
  const { version, lang, t } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';

  return (
    <div className="kp-hub-pad" data-screen-label="Radar" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px',
      background: isV2 ? k.bg : '#fafafa', fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <h1 style={{ margin: '0 0 24px', fontSize: 26, fontWeight: 800 }}>{t.radar}</h1>

        <div className="kp-prof-grid-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 20 }}>
          {[
            { l: fr ? 'Progression moyenne' : 'Avg progress', v: '65%', c: '#16A34A' },
            { l: fr ? 'Notions maîtrisées' : 'Mastered', v: '31', c: '#2563EB' },
            { l: fr ? 'À consolider' : 'To consolidate', v: '14', c: '#F97316' },
            { l: fr ? 'Critiques' : 'Critical', v: '4', c: '#DC2626' },
          ].map((s) => (
            <Card key={s.l} k={k} isV2={isV2} padding={16}>
              <div style={{ fontSize: 12, color: k.textMuted, marginBottom: 6 }}>{s.l}</div>
              <div style={{ fontSize: 26, fontWeight: 800, color: s.c }}>{s.v}</div>
            </Card>
          ))}
        </div>

        <div className="kp-prof-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
          <Card k={k} isV2={isV2}>
            <div className="kp-eyebrow" style={{ marginBottom: 12 }}>{fr ? 'Compétences · Classe L3' : 'Skills · L3 class'}</div>
            <svg viewBox="0 0 200 200" width="100%" style={{ maxHeight: 220 }}>
              <polygon points="100,20 170,70 150,150 50,150 30,70" fill={isV2 ? k.primarySoft : '#eff6ff'} stroke={k.primary} strokeWidth="1.5" opacity="0.5" />
              <polygon points="100,40 150,75 135,130 65,130 50,75" fill={k.primary} opacity="0.2" stroke={k.primary} strokeWidth="2" />
              {['Mém.', 'Comp.', 'Appl.', 'Anal.', 'Synth.'].map((label, i) => {
                const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
                return (
                  <text key={label} x={100 + Math.cos(angle) * 85} y={100 + Math.sin(angle) * 85}
                    textAnchor="middle" fontSize="9" fill={k.textMuted}>{label}</text>
                );
              })}
            </svg>
          </Card>

          <Card k={k} isV2={isV2}>
            <div className="kp-eyebrow" style={{ marginBottom: 12 }}>{fr ? 'Heatmap FAQ · 7 jours' : 'FAQ heatmap · 7 days'}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {TOPICS.map((topic, ti) => (
                <div key={topic} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 90, fontSize: 10, color: k.textMuted, flexShrink: 0 }}>{topic}</span>
                  <div style={{ display: 'flex', gap: 3, flex: 1 }}>
                    {HEAT[ti].map((v, di) => <HeatCell key={di} v={v} k={k} isV2={isV2} />)}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10, fontSize: 10, color: k.textFaint }}>
              {DAYS.map((d) => <span key={d} style={{ flex: 1, textAlign: 'center', marginLeft: d === 'Lun' ? 98 : 0 }}>{d}</span>)}
            </div>
          </Card>
        </div>

        <Card k={k} isV2={isV2}>
          <div className="kp-eyebrow" style={{ marginBottom: 12 }}>{fr ? 'Risque de décrochage' : 'Dropout risk'}</div>
          {[
            { name: 'Lucas M.', risk: 'Élevé', notion: 'Charge extrinsèque', last: '3j', pct: 32 },
            { name: 'Emma R.', risk: 'Moyen', notion: 'Seuil rentabilité', last: '5j', pct: 48 },
            { name: 'Mehdi Chafik', risk: 'Élevé', notion: 'Modèles probabilistes', last: '14j', pct: 18 },
          ].map((s) => (
            <div key={s.name} style={{
              display: 'flex', alignItems: 'center', gap: 16, padding: '12px 0',
              borderTop: `1px solid ${k.border}`,
            }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>{s.name}</div>
                <div style={{ fontSize: 12, color: k.textMuted }}>{s.notion} · {fr ? 'Inactif' : 'Inactive'} {s.last}</div>
                <div style={{ maxWidth: 200, marginTop: 6 }}><ProgressBar pct={s.pct} /></div>
              </div>
              <Pill tone={s.risk === 'Élevé' ? 'red' : 'orange'} k={k} isV2={isV2}>{s.risk}</Pill>
              <Button variant="secondary" size="sm" k={k} isV2={isV2}>{fr ? 'Contacter' : 'Contact'}</Button>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
