import { KapsulIcons as Icons } from '../icons.jsx';
import { Card, ProgressBar, Pill, SectionHeader, masteryTheme } from '../primitives.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useLearningState } from './useLearningState.jsx';

function stateBreakdown(pct) {
  if (pct >= 80) return { label: 'Maîtrisé', tone: 'green' };
  if (pct >= 60) return { label: 'Bonne base', tone: 'blue' };
  if (pct >= 40) return { label: 'À consolider', tone: 'orange' };
  return { label: 'Urgent', tone: 'red' };
}

export function SubjectsScreen() {
  const { version, lang } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';
  const { state, loading, isComputed } = useLearningState();

  const subjects = state.subjects?.length ? state.subjects : [];
  const avgMastery = subjects.length
    ? Math.round(subjects.reduce((s, c) => s + (c.mastery ?? 0) * 100, 0) / subjects.length)
    : Math.round((state.overall_mastery ?? 0.71) * 100);
  const avgRecall = subjects.length
    ? Math.round(subjects.reduce((s, c) => s + (c.recall_rate ?? 0) * 100, 0) / subjects.length)
    : Math.round((state.kpis?.recall_rate ?? 0.74) * 100);

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  if (loading) {
    return (
      <div className="kp-hub-pad" style={{ flex: 1, padding: 32, ...bgStyle, fontFamily: k.fontUI }}>
        <div style={{ height: 80, background: k.border, borderRadius: 12, opacity: 0.4 }} />
      </div>
    );
  }

  return (
    <div data-screen-label="Matières" className="kp-hub-pad" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>
              {fr ? 'Matières' : 'Subjects'}
            </h1>
            <p style={{ margin: 0, fontSize: 14, color: k.textMuted }}>
              {fr ? 'Maîtrise, rappel et lacunes par cours' : 'Mastery, recall and gaps per course'}
            </p>
          </div>
          <Pill tone={isComputed ? 'green' : 'slate'} k={k} isV2={isV2}>
            {isComputed ? (fr ? 'Calculé' : 'Computed') : (fr ? 'Valeurs par défaut' : 'Defaults')}
          </Pill>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 12, marginBottom: 24 }}>
          {[
            { v: `${avgMastery}%`, l: fr ? 'Score moyen' : 'Average score', c: k.primary },
            { v: `${avgRecall}%`, l: fr ? 'Taux de rappel' : 'Recall rate', c: '#059669' },
            { v: String(subjects.reduce((s, c) => s + (c.gaps || 0), 0)), l: fr ? 'Lacunes totales' : 'Total gaps', c: '#ea580c' },
          ].map((item) => (
            <Card key={item.l} k={k} isV2={isV2} style={{ textAlign: 'center', padding: '16px 12px' }}>
              <div style={{ fontSize: 24, fontWeight: 900, color: item.c }}>{item.v}</div>
              <div style={{ fontSize: 11, color: k.textMuted, marginTop: 4 }}>{item.l}</div>
            </Card>
          ))}
        </div>

        <Card k={k} isV2={isV2}>
          <SectionHeader icon={Icons.Pulse} title={fr ? 'Par matière' : 'By subject'} k={k} isV2={isV2} />
          {subjects.map((subject, i) => {
            const pct = Math.round((subject.mastery ?? 0.71) * 100);
            const mt = masteryTheme(pct);
            const st = stateBreakdown(pct);
            return (
              <div key={subject.id || subject.name} style={{
                padding: '16px 0', borderTop: i ? `1px solid ${k.border}` : 'none',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ fontSize: 15, fontWeight: 700 }}>{subject.name}</span>
                  <Pill tone={st.tone} k={k} isV2={isV2}>{st.label}</Pill>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                  <ProgressBar pct={pct} />
                  <span style={{ fontWeight: 800, color: mt.fg, minWidth: 40 }}>{pct}%</span>
                </div>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 12, color: k.textMuted }}>
                  <span>{fr ? 'Rappel' : 'Recall'}: {Math.round((subject.recall_rate ?? 0) * 100)}%</span>
                  <span>{fr ? 'Lacunes' : 'Gaps'}: {subject.gaps ?? 0}</span>
                  {subject.next_review && (
                    <span>{fr ? 'Prochaine revue' : 'Next review'}: {subject.next_review}</span>
                  )}
                </div>
              </div>
            );
          })}
        </Card>
      </div>
    </div>
  );
}
