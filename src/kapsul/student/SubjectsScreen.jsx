import { useEffect, useMemo, useState, useCallback } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import { Button } from '../primitives.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { seed, DEMO_STATE_COLORS } from '../../demo/seedData.js';
import { useLearningState, FALLBACK_LEARNING_STATE } from './useLearningState.jsx';
import { getStudentLibrary, fetchCourseKnowledgeGraph } from '../chat-mvp/api.js';
import { courseGraphToMapData } from '../chat-mvp/courseGraphAdapter.js';
import { buildRealSubjectCards } from './subjectCourses.js';
import { normalizeSubject, filterMasteryForCourse } from './normalizeSubject.js';
import { CONCEPT_STATE_META, CONCEPT_STATE_ORDER } from './conceptState.js';
import { SubjectCard } from './SubjectCard.jsx';
import { SubjectPanel } from './SubjectPanel.jsx';
import { KAPSUL_I18N } from '../i18n.js';
import {
  launchConceptChat,
  buildConceptLaunchPrompt,
  buildBulkReviewPrompt,
  reviewModeForState,
} from './launchConceptChat.js';
import { useHelperTips } from '../onboarding/HelperTipsContext.jsx';

function plural(n, one, other) {
  return n === 1 ? one : other;
}

function subjectsSubtitle(nSubjects, nConcepts, t) {
  const matieres = t.subjectsActiveCount
    .replace('{n}', String(nSubjects))
    .replace('{word}', plural(nSubjects, t.subjectsActiveOne, t.subjectsActiveOther));
  const notions = t.subjectsSyllabusCount
    .replace('{n}', String(nConcepts))
    .replace('{word}', plural(nConcepts, t.subjectsNotionOne, t.subjectsNotionOther));
  return `${matieres} · ${notions}`;
}

function DemoSubjectCard({ subject, k, isV2, fr }) {
  return (
    <div style={{
      background: isV2 ? k.surface : '#fff',
      border: `1px solid ${k.border}`,
      borderRadius: 16, padding: 20,
    }}>
      <div style={{ fontSize: 17, fontWeight: 800 }}>{subject.nom}</div>
      <div style={{ fontSize: 32, fontWeight: 900, color: k.primary }}>{subject.mastery}%</div>
      <div style={{ fontSize: 12, color: k.textMuted, marginTop: 8 }}>
        {fr ? 'Mode démo' : 'Demo mode'}
      </div>
    </div>
  );
}

function RealSubjectsView({ k, isV2, fr }) {
  const { user } = useAuth();
  const { setScreen, t: shellT } = useKapsul();
  const { showTip } = useHelperTips();
  const t = KAPSUL_I18N[fr ? 'fr' : 'en'] || KAPSUL_I18N.fr;
  const {
    state: learningState,
    loading: learningLoading,
    isFetchFailed,
    isStale,
    reload,
    reviews,
    conceptMastery,
  } = useLearningState();
  const [libraryDocs, setLibraryDocs] = useState([]);
  const [libraryLoading, setLibraryLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [graphByCourse, setGraphByCourse] = useState({});

  useEffect(() => {
    showTip('tip_subjects_first_visit');
  }, [showTip]);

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
  const masteryRows = conceptMastery || state.concept_mastery || [];

  const subjectCards = useMemo(
    () => buildRealSubjectCards(libraryDocs, state.subjects),
    [libraryDocs, state.subjects],
  );

  // Prefetch Graph 1 concepts so cards/header notion counts include nonvu syllabus nodes.
  useEffect(() => {
    const ids = [...new Set(subjectCards.map((c) => c.courseId).filter(Boolean))];
    if (!ids.length) return undefined;
    let cancelled = false;
    Promise.all(ids.map(async (id) => {
      try {
        const res = await fetchCourseKnowledgeGraph(id);
        if (!res?.data) return [id, []];
        return [id, courseGraphToMapData(res.data).concepts || []];
      } catch {
        return [id, []];
      }
    })).then((pairs) => {
      if (cancelled) return;
      setGraphByCourse(Object.fromEntries(pairs));
    });
    return () => { cancelled = true; };
  }, [subjectCards.map((c) => c.courseId).join('|')]);

  const courses = useMemo(
    () => subjectCards.map((card) => normalizeSubject(card, {
      masteryRows,
      graphConcepts: graphByCourse[card.courseId] || null,
      reviews,
      fr,
    })),
    [subjectCards, masteryRows, reviews, fr, graphByCourse],
  );

  const selectedCourse = courses.find((c) => c.id === selectedId) || null;
  const selectedMastery = selectedCourse
    ? filterMasteryForCourse(masteryRows, selectedCourse.courseId, selectedCourse.label)
    : [];

  const handleReviewConcept = useCallback((concept) => {
    if (!concept?.id && !concept?.notion) return;
    const full = selectedCourse?.concepts?.find((c) => c.id === concept.id)
      || concept;
    const mode = concept.reviewMode || reviewModeForState(full.state);
    const promptConcept = { ...full, state: concept.reviewMode ? 'fragile' : full.state };
    launchConceptChat(setScreen, {
      mode,
      draftPrompt: concept.reviewMode
        ? (fr
          ? `Lance une session de révision sur ${full.notion || full.id}.`
          : `Start a revision session on ${full.notion || full.id}.`)
        : buildConceptLaunchPrompt(promptConcept, fr),
      conceptLabel: full.notion || full.id,
      conceptId: full.id || null,
    });
  }, [selectedCourse, setScreen, fr]);

  const handleBulkReview = useCallback(() => {
    if (!selectedCourse) return;
    const concepts = selectedCourse.concepts || [];
    const targets = concepts.filter((c) => c.state !== 'maitrise');
    const list = targets.length ? targets : concepts;
    if (!list.length) return;
    const labels = list.map((c) => c.notion).filter(Boolean);
    launchConceptChat(setScreen, {
      mode: 'recall',
      draftPrompt: buildBulkReviewPrompt(labels, fr),
      conceptLabel: labels[0],
      conceptId: list[0].id || null,
    });
  }, [selectedCourse, setScreen, fr]);

  const totalConcepts = courses.reduce((n, c) => n + (c.concepts?.length || 0), 0);
  const masteredCount = courses.reduce(
    (n, c) => n + (c.stateCount?.maitrise || 0),
    0,
  );
  const totalGaps = courses.reduce((n, c) => n + (c.gaps ?? 0), 0);

  const headerStats = useMemo(() => {
    if (isFetchFailed && !isStale) {
      return [
        { v: '—', l: t.subjectsAvgMastery },
        { v: '—', l: t.subjectsMastered },
        { v: '—', l: t.subjectsGaps },
      ];
    }
    const withPct = courses.filter((s) => s.pct != null);
    const avgMastery = withPct.length
      ? Math.round(withPct.reduce((sum, s) => sum + s.pct, 0) / withPct.length)
      : null;
    const masteredDisplay = kpis.mastered_concepts != null
      ? `${kpis.mastered_concepts}/${Math.max(totalConcepts, kpis.mastered_concepts)}`
      : (totalConcepts ? `${masteredCount}/${totalConcepts}` : '—');
    return [
      avgMastery != null
        ? { v: `${avgMastery}%`, l: t.subjectsAvgMastery }
        : { v: '—', l: t.subjectsAvgMastery },
      { v: masteredDisplay, l: t.subjectsMastered },
      {
        v: t.subjectsGapsNotions
          .replace('{n}', String(totalGaps || kpis.to_review || 0))
          .replace('{word}', plural(
            totalGaps || kpis.to_review || 0,
            t.subjectsGapNotionOne,
            t.subjectsGapNotionOther,
          )),
        l: t.subjectsGaps,
      },
    ];
  }, [courses, kpis, t, isFetchFailed, isStale, totalConcepts, masteredCount, totalGaps]);

  const bgStyle = isV2 ? { background: k.bg } : { background: '#F8FAFC' };

  if (!user) {
    return (
      <div className="kp-hub-pad" style={{ flex: 1, padding: 32, ...bgStyle, fontFamily: k.fontUI, color: k.text }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>{t.subjectsTitle}</h1>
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

  if (!courses.length) {
    return (
      <div className="kp-hub-pad" style={{ flex: 1, padding: 32, ...bgStyle, fontFamily: k.fontUI, color: k.text }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>{t.subjectsMySubjects}</h1>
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
    <div
      data-screen-label="Matières · live"
      className="kapsul-subjects-screen"
      style={{
        flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden',
        background: isV2 ? k.bg : '#F8FAFC', fontFamily: k.fontUI, color: k.text,
      }}
    >
      <div style={{
        padding: '14px 20px 12px', borderBottom: `1px solid ${k.border}`,
        background: isV2 ? k.surface : '#fff', flexShrink: 0,
      }}>
        {isFetchFailed && (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
            marginBottom: 10, padding: '8px 10px', borderRadius: 8,
            background: isStale ? '#FFFBEB' : '#FEF2F2',
            border: `1px solid ${isStale ? '#FDE68A' : '#FECACA'}`,
            fontSize: 12, color: k.text,
          }}>
            <span>
              {isStale ? shellT.learningStaleIndicator : shellT.learningFetchFailed}
              {isStale ? ` — ${shellT.learningFetchFailed}` : ''}
            </span>
            <button
              type="button"
              onClick={() => reload()}
              style={{
                fontWeight: 700, color: k.primary, background: 'none', border: 'none',
                cursor: 'pointer', fontFamily: 'inherit', fontSize: 12,
              }}
            >
              {shellT.learningFetchFailedRetry}
            </button>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <h2 style={{
              margin: '0 0 2px', fontSize: 17, fontWeight: 800,
              color: k.text, letterSpacing: '-0.02em',
            }}>
              {t.subjectsMySubjects}
            </h2>
            <p style={{ margin: 0, fontSize: 12, color: k.textMuted }}>
              {subjectsSubtitle(courses.length, totalConcepts, t)}
            </p>
          </div>
          <div style={{ flex: 1 }} />
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
            {headerStats.map((s) => (
              <div key={s.l} style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: k.primary }}>{s.v}</div>
                <div style={{ fontSize: 10, color: k.textFaint, fontWeight: 600 }}>{s.l}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 14, marginTop: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{
            fontSize: 10, fontWeight: 700, color: k.textFaint,
            textTransform: 'uppercase', letterSpacing: '0.07em',
          }}>
            {t.subjectsStatesLegend}
          </span>
          {CONCEPT_STATE_ORDER.map((id) => {
            const st = CONCEPT_STATE_META[id];
            return (
              <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: st.dot }} />
                <span style={{ fontSize: 11, fontWeight: 600, color: st.color }}>
                  {t[`conceptStateLabel_${id}`]}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="kapsul-subjects-layout" style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
          <div className="kapsul-subjects-grid">
            {courses.map((c) => (
              <SubjectCard
                key={c.id}
                course={c}
                isSelected={selectedId === c.id}
                k={k}
                isV2={isV2}
                fr={fr}
                t={t}
                onSelect={(id) => setSelectedId((cur) => (cur === id ? null : id))}
              />
            ))}
          </div>
        </div>

        {selectedCourse && (
          <>
            <button
              type="button"
              className="kapsul-subjects-sheet-backdrop"
              aria-label={fr ? 'Fermer' : 'Close'}
              onClick={() => setSelectedId(null)}
            />
            <SubjectPanel
              course={selectedCourse}
              masteryRows={selectedMastery}
              k={k}
              isV2={isV2}
              fr={fr}
              t={t}
              onClose={() => setSelectedId(null)}
              onReviewConcept={handleReviewConcept}
              onBulkReview={handleBulkReview}
              onOpenGraph={() => setScreen('mindmap')}
            />
          </>
        )}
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
        <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>
          {fr ? 'Mes matières' : 'My subjects'}
        </h1>
        <p style={{ margin: '0 0 24px', fontSize: 14, color: k.textMuted }}>
          {h.matieresActives} {fr ? 'matières actives' : 'active subjects'} · {h.notionsProgramme}{' '}
          {fr ? 'notions au programme' : 'notions on syllabus'}
        </p>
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
