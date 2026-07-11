import { useEffect, useMemo, useState } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import {
  Card, ProgressBar, Pill, Button,
  masteryTheme, CognitiveLoadMeter,
} from '../primitives.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { seed, DEMO_STATE_COLORS } from '../../demo/seedData.js';
import { useLearningState, FALLBACK_LEARNING_STATE } from './useLearningState.jsx';
import { getStudentLibrary, fetchLearningState } from '../chat-mvp/api.js';
import { buildRealSubjectCards } from './subjectCourses.js';
import { useWeaknessEvidence } from './useWeaknessEvidence.jsx';
import { WeaknessConceptsPanel } from './WeaknessConceptsPanel.jsx';

const LABEL_TONE = {
  Maîtrisé: 'green',
  'Bonne base': 'blue',
  'À consolider': 'orange',
  Urgent: 'red',
};

function formatNextReview(dateStr, fr) {
  if (!dateStr) return '—';
  try {
    const d = new Date(`${String(dateStr).slice(0, 10)}T12:00:00`);
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const diff = Math.round((d - today) / (24 * 60 * 60 * 1000));
    if (diff === 0) return fr ? "Aujourd'hui" : 'Today';
    if (diff === 1) return fr ? 'Demain' : 'Tomorrow';
    if (diff > 1 && diff <= 7) return fr ? `Dans ${diff}j` : `In ${diff}d`;
    return String(dateStr).slice(0, 10);
  } catch {
    return String(dateStr).slice(0, 10);
  }
}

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

function DemoSubjectCard({ subject, k, isV2, fr }) {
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

function RealSubjectCard({ subject, k, isV2, fr, onOpenChat }) {
  const { user } = useAuth();
  const [courseState, setCourseState] = useState(null);
  const [loadingCourse, setLoadingCourse] = useState(false);
  const { concepts: weaknessConcepts, loading: weaknessLoading } = useWeaknessEvidence(subject.courseId);

  useEffect(() => {
    if (!user?.id || !subject.courseId) {
      setCourseState(null);
      return undefined;
    }
    let cancelled = false;
    setLoadingCourse(true);
    fetchLearningState(user.id, {
      courseId: subject.courseId,
      subjectLabel: subject.name,
    })
      .then((data) => { if (!cancelled) setCourseState(data); })
      .catch(() => { if (!cancelled) setCourseState(null); })
      .finally(() => { if (!cancelled) setLoadingCourse(false); });
    return () => { cancelled = true; };
  }, [user?.id, subject.courseId, subject.name]);

  const scopedPct = courseState?.overall_mastery != null
    ? Math.round(courseState.overall_mastery * 100)
    : null;
  const displayPct = subject.masteryPct ?? scopedPct;
  const mt = displayPct != null ? masteryTheme(displayPct) : null;
  const recallPct = subject.recallRate != null
    ? Math.round(subject.recallRate * (subject.recallRate <= 1 ? 100 : 1))
    : null;
  const gaps = subject.gaps != null
    ? subject.gaps
    : (courseState?.weak_concepts?.length ?? null);
  const cognitiveLoad = courseState?.cognitive_load || null;

  return (
    <Card k={k} isV2={isV2} style={{ padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: k.textFaint, letterSpacing: '0.06em' }}>
            {subject.courseId}
          </div>
          <div style={{ fontSize: 17, fontWeight: 800, marginTop: 4 }}>{subject.name}</div>
          {subject.docCount != null && (
            <div style={{ fontSize: 11, color: k.textMuted, marginTop: 4 }}>
              {subject.docCount} {fr ? 'document(s)' : 'document(s)'}
            </div>
          )}
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          {loadingCourse && displayPct == null ? (
            <div style={{ fontSize: 11, color: k.textFaint }}>…</div>
          ) : displayPct != null ? (
            <>
              <div style={{ fontSize: 32, fontWeight: 900, color: k.primary, lineHeight: 1 }}>{displayPct}%</div>
              {mt && (
                <Pill tone={mt.tone} k={k} isV2={isV2} style={{ marginTop: 6 }}>{mt.label}</Pill>
              )}
            </>
          ) : (
            <div style={{ fontSize: 11, fontWeight: 600, color: k.textFaint, maxWidth: 100, lineHeight: 1.3 }}>
              {fr ? 'Pas assez de données' : 'Not enough data'}
            </div>
          )}
        </div>
      </div>

      {displayPct != null && <ProgressBar pct={displayPct} />}

      <div style={{
        display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, margin: '14px 0',
        fontSize: 12, textAlign: 'center',
      }}>
        <div style={{ padding: 8, background: isV2 ? k.surfaceAlt : '#F8FAFC', borderRadius: 10 }}>
          <div style={{ fontWeight: 800, color: recallPct != null ? '#059669' : k.textFaint }}>
            {recallPct != null ? `${recallPct}%` : '—'}
          </div>
          <div style={{ color: k.textMuted, marginTop: 2 }}>{fr ? 'Rappel libre' : 'Free recall'}</div>
        </div>
        <div style={{ padding: 8, background: isV2 ? k.surfaceAlt : '#F8FAFC', borderRadius: 10 }}>
          <div style={{ fontWeight: 800, color: gaps ? '#EA580C' : k.textFaint }}>
            {gaps != null ? gaps : '—'}
          </div>
          <div style={{ color: k.textMuted, marginTop: 2 }}>{fr ? 'Lacunes' : 'Gaps'}</div>
        </div>
        <div style={{ padding: 8, background: isV2 ? k.surfaceAlt : '#F8FAFC', borderRadius: 10 }}>
          <div style={{ fontWeight: 800 }}>{formatNextReview(subject.nextReview, fr)}</div>
          <div style={{ color: k.textMuted, marginTop: 2 }}>{fr ? 'Prochaine' : 'Next'}</div>
        </div>
      </div>

      {cognitiveLoad ? (
        <div style={{ marginBottom: 14 }}>
          <CognitiveLoadMeter level={cognitiveLoad} k={k} isV2={isV2} fr={fr} />
        </div>
      ) : null}

      <WeaknessConceptsPanel
        concepts={weaknessConcepts}
        loading={weaknessLoading}
        k={k}
        isV2={isV2}
        fr={fr}
        variant="sidebar"
        emptyMessage={fr
          ? 'Aucune notion faible détectée pour l\'instant.'
          : 'No weak concepts detected yet.'}
      />

      {onOpenChat && (
        <div style={{ marginTop: 14 }}>
          <Button variant="primary" size="sm" icon={Icons.Play} onClick={onOpenChat} k={k} isV2={isV2}>
            {fr ? 'Ouvrir dans Chat IA' : 'Open in AI Chat'}
          </Button>
        </div>
      )}
    </Card>
  );
}

function SubjectsHeader({ title, subtitle, stats, k, isV2 }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
      <div>
        <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>{title}</h1>
        {subtitle && (
          <p style={{ margin: 0, fontSize: 14, color: k.textMuted }}>{subtitle}</p>
        )}
      </div>
      {stats?.length > 0 && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {stats.map((x) => (
            <div key={x.l} style={{
              textAlign: 'center', padding: '12px 16px', borderRadius: 12,
              border: `1px solid ${k.border}`, background: isV2 ? k.surfaceAlt : '#fff', minWidth: 90,
            }}>
              <div style={{ fontSize: 20, fontWeight: 900, color: k.primary }}>{x.v}</div>
              <div style={{ fontSize: 10, color: k.textMuted, marginTop: 4 }}>{x.l}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RealSubjectsView({ k, isV2, fr }) {
  const { user } = useAuth();
  const { setScreen } = useKapsul();
  const { state: learningState, loading: learningLoading } = useLearningState();
  const [libraryDocs, setLibraryDocs] = useState([]);
  const [libraryLoading, setLibraryLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLibraryLoading(true);
    getStudentLibrary()
      .then((res) => { if (!cancelled) setLibraryDocs(res?.documents || []); })
      .catch(() => { if (!cancelled) setLibraryDocs([]); })
      .finally(() => { if (!cancelled) setLibraryLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const state = learningState || FALLBACK_LEARNING_STATE;
  const kpis = state.kpis || {};

  const subjectCards = useMemo(
    () => buildRealSubjectCards(libraryDocs, state.subjects),
    [libraryDocs, state.subjects],
  );

  const headerStats = useMemo(() => {
    const withPct = subjectCards.filter((s) => s.masteryPct != null);
    const avgMastery = withPct.length
      ? Math.round(withPct.reduce((sum, s) => sum + s.masteryPct, 0) / withPct.length)
      : null;
    const totalGaps = subjectCards.reduce((sum, s) => sum + (s.gaps ?? 0), 0)
      || kpis.to_review
      || 0;
    return [
      avgMastery != null
        ? { v: `${avgMastery}%`, l: fr ? 'Maîtrise moy.' : 'Avg mastery' }
        : { v: '—', l: fr ? 'Maîtrise moy.' : 'Avg mastery' },
      { v: String(kpis.mastered_concepts ?? 0), l: fr ? 'Maîtrisées' : 'Mastered' },
      { v: String(totalGaps), l: fr ? 'Lacunes' : 'Gaps' },
    ];
  }, [subjectCards, kpis, fr]);

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  if (!user) {
    return (
      <div className="kp-hub-pad" style={{ flex: 1, padding: 32, ...bgStyle, fontFamily: k.fontUI, color: k.text }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>{fr ? 'Matières' : 'Subjects'}</h1>
        <p style={{ color: k.textMuted, marginTop: 8, lineHeight: 1.5 }}>
          {fr ? 'Connectez-vous pour voir vos matières.' : 'Sign in to see your subjects.'}
        </p>
      </div>
    );
  }

  if (learningLoading || libraryLoading) {
    return (
      <div className="kp-hub-pad" style={{ flex: 1, padding: 32, ...bgStyle, fontFamily: k.fontUI }}>
        {[120, 100, 80].map((h, i) => (
          <div key={i} style={{ height: h, background: k.border, borderRadius: 12, marginBottom: 16, opacity: 0.5 }} />
        ))}
      </div>
    );
  }

  if (!subjectCards.length) {
    return (
      <div className="kp-hub-pad" style={{ flex: 1, padding: 32, ...bgStyle, fontFamily: k.fontUI, color: k.text }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>{fr ? 'Mes matières' : 'My subjects'}</h1>
        <p style={{ color: k.textMuted, marginTop: 8, lineHeight: 1.5 }}>
          {fr
            ? 'Aucun cours pour l\'instant. Sélectionne des documents dans Chat IA pour commencer.'
            : 'No courses yet. Select library documents in AI Chat to get started.'}
        </p>
        <div style={{ marginTop: 16 }}>
          <Button variant="primary" icon={Icons.Play} onClick={() => setScreen('chat')} k={k} isV2={isV2}>
            {fr ? 'Aller à Chat IA' : 'Go to AI Chat'}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div data-screen-label="Matières · live" className="kp-hub-pad" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <SubjectsHeader
          title={fr ? 'Mes matières' : 'My subjects'}
          subtitle={`${subjectCards.length} ${fr ? 'matières actives' : 'active subjects'}`}
          stats={headerStats}
          k={k}
          isV2={isV2}
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 20 }}>
          {subjectCards.map((s) => (
            <RealSubjectCard
              key={s.courseId || s.name}
              subject={s}
              k={k}
              isV2={isV2}
              fr={fr}
              onOpenChat={() => setScreen('chat')}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function DemoSubjectsView({ k, isV2, fr }) {
  const h = seed.matieresHeader;
  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  return (
    <div data-screen-label="Matières · v3" className="kp-hub-pad" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <SubjectsHeader
          title={fr ? 'Mes matières' : 'My subjects'}
          subtitle={`${h.matieresActives} ${fr ? 'matières actives' : 'active subjects'} · ${h.notionsProgramme} ${fr ? 'notions au programme' : 'notions on syllabus'}`}
          stats={[
            { v: `${h.maitriseMoyenne}%`, l: fr ? 'Maîtrise moy.' : 'Avg mastery' },
            { v: `${h.maitrisees}/${h.notionsProgramme}`, l: fr ? 'Maîtrisées' : 'Mastered' },
            { v: String(h.lacunes), l: fr ? 'Lacunes' : 'Gaps' },
          ]}
          k={k}
          isV2={isV2}
        />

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
            <DemoSubjectCard key={s.code} subject={s} k={k} isV2={isV2} fr={fr} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function SubjectsScreen() {
  const { version, lang } = useKapsul();
  const { demoMode } = useDemoMode();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';

  if (demoMode) {
    return <DemoSubjectsView k={k} isV2={isV2} fr={fr} />;
  }

  return <RealSubjectsView k={k} isV2={isV2} fr={fr} />;
}
