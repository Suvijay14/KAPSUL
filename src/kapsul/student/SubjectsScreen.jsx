import { KapsulIcons as Icons } from '../icons.jsx';
import { Card, ProgressBar, Pill } from '../primitives.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { seed, DEMO_STATE_COLORS } from '../../demo/seedData.js';
// TODO: wire real subject folders via chat-mvp/librarySubjects.js (same source as Chat IA picker).

const LABEL_TONE = {
  Maîtrisé: 'green',
  'Bonne base': 'blue',
  'À consolider': 'orange',
  Urgent: 'red',
};

function EtatBar({ etats, k, isV2 }) {
  const total = etats.maitrise + etats.fragile + etats.confus + etats.nonVu || 1;
  const segs = [
    { k: 'maitrise', c: DEMO_STATE_COLORS.maitrise, n: etats.maitrise },
    { k: 'fragile', c: DEMO_STATE_COLORS.fragile, n: etats.fragile },
    { k: 'confus', c: DEMO_STATE_COLORS.confus, n: etats.confus },
    { k: 'nonVu', c: DEMO_STATE_COLORS.nonVu, n: etats.nonVu },
  ];
  return (
    <div style={{ display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden', background: isV2 ? k.border : '#F1F5F9' }}>
      {segs.filter((s) => s.n > 0).map((s) => (
        <div key={s.k} style={{ width: `${(s.n / total) * 100}%`, background: s.c }} title={`${s.n}`} />
      ))}
    </div>
  );
}

function SubjectCard({ subject, k, isV2, fr }) {
  const tone = LABEL_TONE[subject.label] || 'blue';
  return (
    <Card k={k} isV2={isV2} style={{ padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: k.textFaint, letterSpacing: '0.06em' }}>{subject.code}</div>
          <div style={{ fontSize: 17, fontWeight: 800, marginTop: 4 }}>{subject.nom}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 32, fontWeight: 900, color: k.primary, lineHeight: 1 }}>{subject.mastery}%</div>
          <Pill tone={tone} k={k} isV2={isV2} style={{ marginTop: 6 }}>{subject.label}</Pill>
        </div>
      </div>
      {subject.quiz && (
        <Pill tone="orange" k={k} isV2={isV2} style={{ marginBottom: 12 }}>{subject.quiz}</Pill>
      )}
      <ProgressBar pct={subject.mastery} />
      <div style={{
        display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, margin: '14px 0',
        fontSize: 12, textAlign: 'center',
      }}>
        <div style={{ padding: 8, background: isV2 ? k.surfaceAlt : '#F8FAFC', borderRadius: 10 }}>
          <div style={{ fontWeight: 800, color: '#059669' }}>{subject.rappelLibre}%</div>
          <div style={{ color: k.textMuted, marginTop: 2 }}>{fr ? 'Rappel libre' : 'Free recall'}</div>
        </div>
        <div style={{ padding: 8, background: isV2 ? k.surfaceAlt : '#F8FAFC', borderRadius: 10 }}>
          <div style={{ fontWeight: 800, color: '#EA580C' }}>{subject.lacunes}</div>
          <div style={{ color: k.textMuted, marginTop: 2 }}>{fr ? 'Lacunes' : 'Gaps'}</div>
        </div>
        <div style={{ padding: 8, background: isV2 ? k.surfaceAlt : '#F8FAFC', borderRadius: 10 }}>
          <div style={{ fontWeight: 800 }}>{subject.prochaine}</div>
          <div style={{ color: k.textMuted, marginTop: 2 }}>{fr ? 'Prochaine' : 'Next'}</div>
        </div>
      </div>
      <div style={{ marginBottom: 10 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: k.textFaint, marginBottom: 6 }}>
          {fr ? 'États des notions' : 'Notion states'} · {subject.notions}
        </div>
        <EtatBar etats={subject.etats} k={k} isV2={isV2} />
        <div style={{ display: 'flex', gap: 10, marginTop: 6, fontSize: 10, color: k.textMuted, flexWrap: 'wrap' }}>
          <span>Maîtrisé {subject.etats.maitrise}</span>
          <span>Fragile {subject.etats.fragile}</span>
          <span>Confus {subject.etats.confus}</span>
          <span>Non vu {subject.etats.nonVu}</span>
        </div>
      </div>
      <div style={{ fontSize: 11, fontWeight: 700, color: k.textFaint, marginBottom: 8 }}>
        {fr ? 'Notions à renforcer' : 'Weak notions'}
      </div>
      {subject.top.map((n) => (
        <div key={n.n} style={{
          display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '6px 0',
          borderTop: `1px solid ${k.border}`,
        }}>
          <span>{n.n}</span>
          <span style={{ fontWeight: 700, color: n.p != null && n.p < 50 ? '#DC2626' : k.textMuted }}>
            {n.p != null ? `${n.p}%` : '—'}
          </span>
        </div>
      ))}
    </Card>
  );
}

export function SubjectsScreen() {
  const { version, lang } = useKapsul();
  const { demoMode } = useDemoMode();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';
  const h = seed.matieresHeader;

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  if (!demoMode) {
    return (
      <div className="kp-hub-pad" style={{ flex: 1, padding: 32, ...bgStyle, fontFamily: k.fontUI, color: k.text }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>{fr ? 'Matières' : 'Subjects'}</h1>
        <p style={{ color: k.textMuted, marginTop: 8 }}>
          {fr ? 'Aucune donnée — activez le mode Demo ou connectez-vous.' : 'No data — enable Demo mode or sign in.'}
        </p>
      </div>
    );
  }

  return (
    <div data-screen-label="Matières · v3" className="kp-hub-pad" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>{fr ? 'Mes matières' : 'My subjects'}</h1>
            <p style={{ margin: 0, fontSize: 14, color: k.textMuted }}>
              {h.matieresActives} {fr ? 'matières actives' : 'active subjects'} · {h.notionsProgramme} {fr ? 'notions au programme' : 'notions on syllabus'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {[
              { v: `${h.maitriseMoyenne}%`, l: fr ? 'Maîtrise moy.' : 'Avg mastery' },
              { v: `${h.maitrisees}/${h.notionsProgramme}`, l: fr ? 'Maîtrisées' : 'Mastered' },
              { v: String(h.lacunes), l: fr ? 'Lacunes' : 'Gaps' },
            ].map((x) => (
              <div key={x.l} style={{
                textAlign: 'center', padding: '12px 16px', borderRadius: 12,
                border: `1px solid ${k.border}`, background: isV2 ? k.surfaceAlt : '#fff', minWidth: 90,
              }}>
                <div style={{ fontSize: 20, fontWeight: 900, color: k.primary }}>{x.v}</div>
                <div style={{ fontSize: 10, color: k.textMuted, marginTop: 4 }}>{x.l}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{
          display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap', fontSize: 11, color: k.textMuted,
        }}>
          {Object.entries(DEMO_STATE_COLORS).map(([key, color]) => (
            <span key={key} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
              {key}
            </span>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 20 }}>
          {seed.subjects.map((s) => (
            <SubjectCard key={s.code} subject={s} k={k} isV2={isV2} fr={fr} />
          ))}
        </div>
      </div>
    </div>
  );
}
