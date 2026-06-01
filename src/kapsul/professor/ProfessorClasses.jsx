import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { Card, Pill, Button } from '../primitives.jsx';

const MOCK_CLASSES = [
  { name: 'L3 Sciences cognitives', students: 48, progress: 64, engagement: 78, fragile: 'Charge extrinsèque', agent: 'Explication' },
  { name: 'M1 Psychologie cognitive', students: 32, progress: 71, engagement: 82, fragile: 'Mémoire de travail', agent: 'Socratique' },
];

export function ProfessorClasses() {
  const { version, t } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';

  return (
    <div data-screen-label="Classes" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px',
      background: isV2 ? k.bg : 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
      fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <h1 style={{ margin: '0 0 8px', fontSize: isV2 ? 28 : 24, fontWeight: 700 }}>{t.myClasses}</h1>
        <p style={{ margin: '0 0 24px', color: k.textMuted, fontSize: 14 }}>
          Vue d&apos;ensemble de vos classes et étudiants.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
          {[
            { v: '80', l: 'Étudiants actifs' },
            { v: '64%', l: 'Progression moy.' },
            { v: '78%', l: 'Engagement IA' },
            { v: '7', l: 'À accompagner' },
          ].map((s) => (
            <Card key={s.l} k={k} isV2={isV2} padding={16}>
              <div style={{ fontSize: 24, fontWeight: 900, color: k.text }}>{s.v}</div>
              <div style={{ fontSize: 12, color: k.textMuted, marginTop: 4 }}>{s.l}</div>
            </Card>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
          {MOCK_CLASSES.map((c) => (
            <Card key={c.name} k={k} isV2={isV2}>
              <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 12 }}>{c.name}</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                <Pill tone="blue" k={k} isV2={isV2}>{c.students} étudiants</Pill>
                <Pill tone="green" k={k} isV2={isV2}>{c.progress}% prog.</Pill>
              </div>
              <div style={{ fontSize: 13, color: k.textMuted, marginBottom: 8 }}>
                Notion fragile : <strong style={{ color: k.warning }}>{c.fragile}</strong>
              </div>
              <div style={{ fontSize: 13, color: k.textMuted }}>
                Agent dominant : {c.agent}
              </div>
              <Button variant="secondary" size="sm" k={k} isV2={isV2} style={{ marginTop: 14 }}>
                Voir la classe
              </Button>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
