import { KapsulIcons as Icons } from '../icons.jsx';
import {
  Card, ScoreRing, SectionHeader, CognitiveLoadMeter, ZPDStatus, Pill,
} from '../primitives.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { seed, DEMO_STATE_COLORS, signals } from '../../demo/seedData.js';

export function StudentAnalyticsScreen() {
  const { version, lang } = useKapsul();
  const { demoMode } = useDemoMode();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';
  const a = seed.analytics;

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  if (!demoMode) {
    return (
      <div className="kp-hub-pad" style={{ flex: 1, padding: 32, ...bgStyle, fontFamily: k.fontUI }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>{fr ? 'Analytique' : 'Analytics'}</h1>
        <p style={{ color: k.textMuted }}>{fr ? 'Pas encore de signaux agrégés.' : 'No aggregated signals yet.'}</p>
      </div>
    );
  }

  const maxTrend = Math.max(...a.masteryTrend.map((p) => p.v));

  return (
    <div data-screen-label="Analytics · v3" className="kp-hub-pad" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>{fr ? 'Analytique' : 'Analytics'}</h1>
            <p style={{ margin: 0, fontSize: 14, color: k.textMuted }}>
              {fr ? 'Signaux d\'apprentissage agrégés (démo)' : 'Aggregated learning signals (demo)'}
            </p>
          </div>
          <Pill tone="slate" k={k} isV2={isV2}>{fr ? 'Données démo' : 'Demo data'}</Pill>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 16, marginBottom: 24 }}>
          <Card k={k} isV2={isV2} style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <ScoreRing pct={signals.overallMastery} size={88} k={k} isV2={isV2} />
            <div>
              <div style={{ fontSize: 12, color: k.textMuted }}>{fr ? 'Maîtrise globale' : 'Overall mastery'}</div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{a.weekly.recallRate}% {fr ? 'rappel' : 'recall'}</div>
            </div>
          </Card>
          <Card k={k} isV2={isV2}><CognitiveLoadMeter level="moderate" k={k} isV2={isV2} fr={fr} /></Card>
          <Card k={k} isV2={isV2}><ZPDStatus state={signals.zpd} k={k} fr={fr} /></Card>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 12, marginBottom: 24 }}>
          {[
            { v: `${a.weekly.quizDone}/${a.weekly.quizTotal}`, l: fr ? 'Quiz semaine' : 'Weekly quiz' },
            { v: `${a.weekly.revDone}/${a.weekly.revTotal}`, l: fr ? 'Révisions' : 'Reviews' },
            { v: `${a.weekly.recallRate}%`, l: fr ? 'Taux rappel' : 'Recall rate' },
          ].map((x) => (
            <Card key={x.l} k={k} isV2={isV2} style={{ textAlign: 'center', padding: 14 }}>
              <div style={{ fontSize: 22, fontWeight: 900, color: k.primary }}>{x.v}</div>
              <div style={{ fontSize: 11, color: k.textMuted, marginTop: 4 }}>{x.l}</div>
            </Card>
          ))}
        </div>

        <Card k={k} isV2={isV2} style={{ marginBottom: 20 }}>
          <SectionHeader icon={Icons.Pulse} title={fr ? 'Évolution maîtrise (6 sem.)' : 'Mastery trend (6 wks)'} k={k} isV2={isV2} />
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 120, padding: '8px 0' }}>
            {a.masteryTrend.map((p) => (
              <div key={p.w} style={{ flex: 1, textAlign: 'center' }}>
                <div style={{
                  height: `${(p.v / maxTrend) * 90}px`, background: k.gradientEnergy || k.primary,
                  borderRadius: 6, marginBottom: 6, minHeight: 4,
                }} />
                <div style={{ fontSize: 10, color: k.textMuted }}>{p.w}</div>
                <div style={{ fontSize: 11, fontWeight: 700 }}>{p.v}%</div>
              </div>
            ))}
          </div>
          <p style={{ margin: '12px 0 0', fontSize: 13, color: '#059669', fontWeight: 600 }}>{a.weekly.highlight}</p>
        </Card>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
          <Card k={k} isV2={isV2}>
            <SectionHeader icon={Icons.Pulse} title={fr ? 'Par matière' : 'By subject'} k={k} isV2={isV2} />
            {a.perSubject.map((s) => (
              <div key={s.code} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: `1px solid ${k.border}` }}>
                <span style={{ fontWeight: 700, width: 36 }}>{s.code}</span>
                <div style={{ flex: 1, height: 8, borderRadius: 4, background: isV2 ? k.border : '#F1F5F9', overflow: 'hidden' }}>
                  <div style={{ width: `${s.v}%`, height: '100%', background: k.primary, borderRadius: 4 }} />
                </div>
                <span style={{ fontWeight: 800, minWidth: 40 }}>{s.v}%</span>
              </div>
            ))}
          </Card>
          <Card k={k} isV2={isV2}>
            <SectionHeader icon={Icons.Pulse} title={fr ? 'Répartition états' : 'State breakdown'} k={k} isV2={isV2} />
            {Object.entries(a.stateBreakdown).map(([key, n]) => (
              <div key={key} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderTop: `1px solid ${k.border}`, fontSize: 13 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: DEMO_STATE_COLORS[key] || k.textMuted }} />
                  {key}
                </span>
                <strong>{n}</strong>
              </div>
            ))}
          </Card>
        </div>

        <Card k={k} isV2={isV2}>
          <SectionHeader icon={Icons.Pulse} title={fr ? 'Rappel par jour' : 'Recall by day'} k={k} isV2={isV2} />
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 80 }}>
            {a.recallByDay.map((d) => (
              <div key={d.d} style={{ flex: 1, textAlign: 'center' }}>
                <div style={{
                  height: d.v ? `${d.v}px` : 4, background: d.v ? '#059669' : k.border,
                  borderRadius: 4, marginBottom: 4,
                }} />
                <div style={{ fontSize: 10, color: k.textMuted }}>{d.d}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
