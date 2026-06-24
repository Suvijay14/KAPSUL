import { KapsulIcons as Icons } from '../icons.jsx';
import { Card, CognitiveLoadMeter, Pill, ScoreRing, SectionHeader, ZPDStatus } from '../primitives.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useLearningState } from './useLearningState.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { SEED } from '../../demo/seedData.js';

export function StudentAnalyticsScreen() {
  const { version, lang } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';
  const { state, loading, isComputed, masteryPct } = useLearningState();
  const { demoMode } = useDemoMode();

  const kpis = state.kpis || {};
  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  if (loading) {
    return (
      <div className="kp-hub-pad" style={{ flex: 1, padding: 32, ...bgStyle, fontFamily: k.fontUI }}>
        <div style={{ height: 120, background: k.border, borderRadius: 12, opacity: 0.4 }} />
      </div>
    );
  }

  return (
    <div data-screen-label="Analytics" className="kp-hub-pad" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 900, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>
              {fr ? 'Analytique' : 'Analytics'}
            </h1>
            <p style={{ margin: 0, fontSize: 14, color: k.textMuted }}>
              {fr ? 'Signaux d\'apprentissage agrégés' : 'Aggregated learning signals'}
            </p>
          </div>
          <Pill tone={isComputed ? 'green' : 'slate'} k={k} isV2={isV2}>
            {isComputed ? (fr ? 'Calculé' : 'Computed') : (fr ? 'Par défaut' : 'Default')}
          </Pill>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 16, marginBottom: 24 }}>
          <Card k={k} isV2={isV2} style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <ScoreRing pct={masteryPct} size={88} k={k} isV2={isV2} />
            <div>
              <div style={{ fontSize: 12, color: k.textMuted }}>{fr ? 'Maîtrise globale' : 'Overall mastery'}</div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{Math.round((kpis.recall_rate ?? 0.74) * 100)}% {fr ? 'rappel' : 'recall'}</div>
            </div>
          </Card>
          <Card k={k} isV2={isV2}>
            <CognitiveLoadMeter level={state.cognitive_load} k={k} isV2={isV2} fr={fr} />
          </Card>
          <Card k={k} isV2={isV2}>
            <ZPDStatus state={state.zpd_state} k={k} fr={fr} />
          </Card>
        </div>

        <Card k={k} isV2={isV2}>
          <SectionHeader icon={Icons.Pulse} title={fr ? 'Indicateurs clés' : 'Key indicators'} k={k} isV2={isV2} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 16 }}>
            {[
              { v: kpis.quizzes_done ?? 0, l: fr ? 'Quiz réalisés' : 'Quizzes' },
              { v: kpis.mastered_concepts ?? 0, l: fr ? 'Notions maîtrisées' : 'Mastered' },
              { v: kpis.to_review ?? 0, l: fr ? 'À revoir' : 'To review' },
              { v: kpis.next_deadline_days ?? 2, l: fr ? 'Jours avant échéance' : 'Days to deadline' },
            ].map((item) => (
              <div key={item.l} style={{ textAlign: 'center', padding: 12, background: isV2 ? k.surfaceAlt : '#F8FAFC', borderRadius: 12 }}>
                <div style={{ fontSize: 24, fontWeight: 900, color: k.primary }}>{item.v}</div>
                <div style={{ fontSize: 11, color: k.textMuted, marginTop: 4 }}>{item.l}</div>
              </div>
            ))}
          </div>
        </Card>

        {demoMode && (
          <Card k={k} isV2={isV2} style={{ marginTop: 20 }}>
            <SectionHeader icon={Icons.Clock} title={fr ? 'Activité récente' : 'Recent activity'} k={k} isV2={isV2} />
            {SEED.learningEvents.map((ev, i) => (
              <div key={`${ev.date}-${ev.concept}`} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '10px 0', borderTop: i ? `1px solid ${k.border}` : 'none',
                fontSize: 13,
              }}>
                <span>{ev.concept}</span>
                <span style={{ color: ev.correct ? '#059669' : '#dc2626', fontWeight: 600 }}>
                  {ev.correct ? (fr ? 'Réussi' : 'Correct') : (fr ? 'À revoir' : 'Review')}
                </span>
              </div>
            ))}
          </Card>
        )}
      </div>
    </div>
  );
}
