import { useState, useEffect, useMemo } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import {
  Card, Button, ScoreRing, ProgressBar, Pill,
  masteryTheme, SectionHeader,
  CognitiveLoadMeter, ZPDStatus,
} from '../primitives.jsx';
import { useKapsul } from '../shell.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useLearningState, FALLBACK_LEARNING_STATE } from './useLearningState.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { DemoHubView } from '../../demo/DemoHubView.jsx';
import { getStudentLibrary } from '../chat-mvp/api.js';
import { groupDocumentsBySubject, UNCategorized_SUBJECT_KEY } from '../chat-mvp/librarySubjects.js';
import { resolveCourseId, DEFAULT_COURSE_ID } from '../chat-mvp/courseGraphAdapter.js';
import { useOrchestratorRecommendation } from './useOrchestratorRecommendation.jsx';
import { OrchestratorRecommendationCard } from './OrchestratorRecommendationCard.jsx';
import { useWeaknessEvidence } from './useWeaknessEvidence.jsx';
import { WeaknessConceptsPanel } from './WeaknessConceptsPanel.jsx';

const PRIORITY_THEME = {
  high: { bg: '#fef2f2', bd: '#fca5a5', fg: '#dc2626', label: 'Priorité élevée' },
  medium: { bg: '#fff7ed', bd: '#fdba74', fg: '#ea580c', label: 'Priorité moyenne' },
  low: { bg: '#f0fdf4', bd: '#86efac', fg: '#16a34a', label: 'Priorité faible' },
};

const BASE = import.meta.env.VITE_API_BASE ?? '';

async function fetchBriefing(sessionId) {
  try {
    const res = await fetch(`${BASE}/api/student/morning-briefing/${sessionId}`, { method: 'POST' });
    if (!res.ok) return null;
    return res.json();
  } catch { return null; }
}

function MemoryTimeline({ reviews, k, isV2, fr }) {
  if (!reviews?.length) {
    return (
      <div style={{ fontSize: 12, color: k.textMuted, padding: '8px 0' }}>
        {fr ? 'Aucun rappel programmé pour l\'instant.' : 'No reviews scheduled yet.'}
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {reviews.slice(0, 5).map((r) => (
        <div key={r.id || `${r.concept_id}-${r.scheduled_for}`} style={{
          display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px',
          borderRadius: 10, background: isV2 ? k.surfaceAlt : '#F8FAFC',
          border: `1px solid ${k.border}`,
        }}>
          <Icons.Clock size={14} style={{ color: k.primary, flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {r.concept_name || r.concept_id}
            </div>
            <div style={{ fontSize: 11, color: k.textMuted }}>
              {r.review_type === 'flashcard' ? (fr ? 'Flashcard' : 'Flashcard') : (fr ? 'Rappel' : 'Recall')}
              {' · '}{r.scheduled_for}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}


/** Real-mode courses: library document folders (proxy for enrolment) + mastery from API. */
function slugCourse(name) {
  return (name || '').trim().toLowerCase().replace(/\s+/g, '-');
}

function buildRealCourses(libraryDocs, subjects) {
  const masteryByCourseId = {};
  const masteryByName = {};
  for (const s of subjects || []) {
    if (s.mastery == null) continue;
    if (s.course_id) {
      masteryByCourseId[s.course_id] = s.mastery;
      masteryByCourseId[slugCourse(s.course_id)] = s.mastery;
    }
    masteryByName[s.name] = s.mastery;
    masteryByName[s.name.toLowerCase()] = s.mastery;
    masteryByName[slugCourse(s.name)] = s.mastery;
  }
  const folders = groupDocumentsBySubject(libraryDocs).filter(
    (f) => f.key !== UNCategorized_SUBJECT_KEY,
  );

  if (folders.length) {
    return folders.map((f) => {
      const docIds = (f.documents || []).map((d) => d.id);
      const resolvedCid = resolveCourseId(docIds, libraryDocs);
      const mastery = (resolvedCid
        ? (masteryByCourseId[resolvedCid] ?? masteryByCourseId[slugCourse(resolvedCid)])
        : null)
        ?? masteryByName[f.name]
        ?? masteryByName[f.name?.toLowerCase()]
        ?? masteryByName[slugCourse(f.name)]
        ?? null;
      return {
        name: f.name,
        pct: mastery != null ? Math.round(mastery * (mastery <= 1 ? 100 : 1)) : null,
        quiz: null,
        trend: null,
        spark: null,
        docCount: f.docCount,
      };
    });
  }

  if (subjects?.length) {
    return subjects.map((s) => ({
      name: s.name,
      pct: s.mastery != null ? Math.round(s.mastery * (s.mastery <= 1 ? 100 : 1)) : null,
      quiz: s.gaps ?? null,
      trend: null,
      spark: null,
      docCount: null,
    }));
  }

  return [];
}

export function StudentDashboard({ sessionId, onStartChat, k, isV2 }) {
  const { lang, t } = useKapsul();
  const { user } = useAuth();
  const { demoMode } = useDemoMode();
  const {
    state: learningState,
    reviews,
    loading: learningLoading,
    hasMasteryData,
    isComputed,
  } = useLearningState();
  const fr = lang === 'fr';

  if (demoMode) {
    return <DemoHubView onStartChat={onStartChat} k={k} isV2={isV2} />;
  }

  const [briefing, setBriefing] = useState('');
  const [libraryDocs, setLibraryDocs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getStudentLibrary()
      .then((res) => { if (!cancelled) setLibraryDocs(res?.documents || []); })
      .catch(() => { if (!cancelled) setLibraryDocs([]); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!sessionId) {
      setLoading(learningLoading);
      return () => { cancelled = true; };
    }
    setLoading(true);
    fetchBriefing(sessionId).then((brief) => {
      if (cancelled) return;
      if (brief) setBriefing(brief.briefing || '');
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) setLoading(learningLoading);
  }, [sessionId, learningLoading]);

  const state = learningState || FALLBACK_LEARNING_STATE;
  const kpis = state.kpis || {};
  const defaultsUsed = state.defaults_used || {};

  const realCourses = useMemo(
    () => buildRealCourses(libraryDocs, state.subjects),
    [libraryDocs, state.subjects],
  );

  const dashboardCourseId = useMemo(() => {
    const subjectWithData = (state.subjects || []).find(
      (s) => s.course_id && s.mastery != null,
    );
    if (subjectWithData?.course_id) {
      return subjectWithData.course_id;
    }
    const folders = groupDocumentsBySubject(libraryDocs).filter(
      (f) => f.key !== UNCategorized_SUBJECT_KEY,
    );
    if (folders.length) {
      const docIds = (folders[0].documents || []).map((d) => d.id);
      return resolveCourseId(docIds, libraryDocs) || DEFAULT_COURSE_ID;
    }
    const tagged = (libraryDocs || []).find((d) => d.course_id);
    return tagged?.course_id || DEFAULT_COURSE_ID;
  }, [libraryDocs, state.subjects]);

  const { recommendation: orchestratorRec, loading: orchestratorLoading } =
    useOrchestratorRecommendation(dashboardCourseId);

  const { concepts: weaknessConcepts, loading: weaknessLoading } =
    useWeaknessEvidence(dashboardCourseId);

  const displayPriorities = (state.daily_priorities || []).slice(0, 5).map((c, i) => ({
    notion: c.notion || c.concept,
    course: c.course,
    priority: c.priority || (c.priority_score >= 5 ? 'high' : c.priority_score >= 2 ? 'medium' : 'low'),
    time: c.time || 10 + i * 2,
    errors: c.errors || 0,
    examIn: c.examIn || 7 - i,
  }));

  const interleaved = state.interleaved_recommendation;

  const ringPct = hasMasteryData && state.overall_mastery != null
    ? Math.round(state.overall_mastery * 100)
    : null;
  const ringEmptyLabel = fr ? 'Pas encore\nde données' : 'No data\nyet';

  const showCognitiveLoad = isComputed && !defaultsUsed.cognitive_load;
  const showZpd = isComputed && !defaultsUsed.zpd_state;

  const sourceLabel = state.source === 'computed'
    ? (fr ? 'Calculé' : 'Computed')
    : state.source === 'no_data_yet'
      ? (fr ? 'Pas encore de données' : 'No data yet')
      : (fr ? 'Valeurs par défaut' : 'Default values');

  const locale = fr ? 'fr-FR' : 'en-US';
  const studentName = user?.full_name?.split(' ')[0] || (fr ? 'Étudiant' : 'Student');

  if (loading || learningLoading) {
    return (
      <div className="kp-hub-pad" style={{ flex: 1, padding: 32, background: isV2 ? k.bg : '#fafafa', fontFamily: k.fontUI }}>
        {[120, 100, 80].map((h, i) => (
          <div key={i} style={{ height: h, background: k.border, borderRadius: 12, marginBottom: 16, opacity: 0.5 }} />
        ))}
      </div>
    );
  }

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  return (
    <div data-screen-label="02 Hub" className="kp-hub-pad" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle,
      fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* Block A */}
        <Card k={k} isV2={isV2} style={{ position: 'relative', overflow: 'hidden', borderRadius: 20 }}>
          {!isV2 && (
            <>
              <div style={{ position: 'absolute', top: -60, right: -60, width: 280, height: 280, background: 'radial-gradient(circle,rgba(37,99,235,0.07),transparent 65%)', pointerEvents: 'none' }} />
              <div style={{ position: 'absolute', bottom: -40, left: '40%', width: 200, height: 200, background: 'radial-gradient(circle,rgba(249,115,22,0.06),transparent 65%)', pointerEvents: 'none' }} />
            </>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 28, flexWrap: 'wrap', position: 'relative', zIndex: 1 }}>
            <div data-tour="mastery-ring">
              <ScoreRing pct={ringPct} size={120} k={k} isV2={isV2} emptyLabel={ringEmptyLabel} />
            </div>
            <div style={{ flex: 1, minWidth: 260 }}>
              <div className="kp-eyebrow" style={{ marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span>{new Date().toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
                <Pill tone={state.source === 'computed' ? 'green' : 'slate'} k={k} isV2={isV2}>{sourceLabel}</Pill>
              </div>
              <h1 style={{ margin: '0 0 6px', fontWeight: 800, fontSize: 28, letterSpacing: '-0.02em' }}>
                {fr ? 'Bonjour, ' : 'Hello, '}
                <span className="kp-text-gradient">{studentName}</span>
              </h1>
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 14 }}>
                {showCognitiveLoad ? (
                  <CognitiveLoadMeter level={state.cognitive_load} k={k} isV2={isV2} fr={fr} />
                ) : (
                  <div style={{ fontSize: 11, color: k.textFaint, fontStyle: 'italic' }}>
                    {fr ? 'Charge cognitive : pas encore de données' : 'Cognitive load: no data yet'}
                  </div>
                )}
                {showZpd ? (
                  <ZPDStatus state={state.zpd_state} k={k} fr={fr} />
                ) : (
                  <div style={{ fontSize: 11, color: k.textFaint, fontStyle: 'italic' }}>
                    {fr ? 'ZPD : pas encore de données' : 'ZPD: no data yet'}
                  </div>
                )}
              </div>
              {briefing ? (
                <div style={{
                  display: 'inline-flex', alignItems: 'flex-start', gap: 10,
                  background: isV2 ? k.surfaceAlt : '#f8faff',
                  border: `1px solid ${isV2 ? k.border : '#dbeafe'}`,
                  borderRadius: 12, padding: '10px 14px', marginBottom: 14, maxWidth: 680,
                }}>
                  <Icons.Sparkle size={16} style={{ color: k.primary, flexShrink: 0, marginTop: 2 }} />
                  <span style={{ fontSize: 13, color: k.textMuted, lineHeight: 1.55 }}
                    dangerouslySetInnerHTML={{ __html: briefing }}
                  />
                </div>
              ) : (
                <p style={{ margin: '0 0 14px', fontSize: 13, color: k.textMuted, lineHeight: 1.55, fontStyle: 'italic' }}>
                  {fr
                    ? 'Lance une session de chat pour commencer à construire ton profil d\'apprentissage.'
                    : 'Start a chat session to begin building your learning profile.'}
                </p>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span data-tour="revision-cta" style={{ display: 'inline-flex' }}>
                  <Button variant="dark" icon={Icons.Play} onClick={onStartChat} k={k} isV2={isV2}>
                    {fr ? 'Lancer ma session de révision' : 'Start revision session'}
                  </Button>
                </span>
              </div>
            </div>
            <div className="kp-hub-kpis" style={{ display: 'flex', gap: 12, flexShrink: 0 }}>
              {[
                { v: String(kpis.quizzes_done ?? 0), l: fr ? 'Quiz réalisés' : 'Quizzes done', ic: Icons.Check, c: '#2563eb', bg: '#eff6ff' },
                { v: String(kpis.mastered_concepts ?? 0), l: fr ? 'Notions maîtrisées' : 'Concepts mastered', ic: Icons.Check, c: '#059669', bg: '#ecfdf5' },
                { v: String(kpis.to_review ?? 0), l: fr ? 'À revoir' : 'To review', ic: Icons.Bell, c: '#ea580c', bg: '#fff7ed' },
                kpis.next_deadline_days != null
                  ? { v: String(kpis.next_deadline_days), l: fr ? 'Jours avant échéance' : 'Days to deadline', ic: Icons.Clock, c: '#9333ea', bg: '#faf5ff' }
                  : null,
              ].filter(Boolean).map((item) => (
                <div key={item.l} className="kp-hub-kpi-item" style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                  padding: '14px 16px', background: isV2 ? k.surfaceAlt : item.bg,
                  borderRadius: 14, border: `1px solid ${item.c}20`, minWidth: 80,
                }}>
                  <item.ic size={18} style={{ color: item.c }} />
                  <span style={{ fontWeight: 900, fontSize: 22, color: k.text, lineHeight: 1 }}>{item.v}</span>
                  <span style={{ fontSize: 10, fontWeight: 600, color: k.textMuted, textAlign: 'center', lineHeight: 1.3 }}>{item.l}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Blocks B — courses only (weekly goals hidden: no goal backend) */}
        <div className="kp-hub-grid-2-1" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 20 }}>
          <Card k={k} isV2={isV2}>
            <SectionHeader icon={Icons.Pulse} title={fr ? 'Mes cours' : 'My courses'}
              badge={realCourses.length ? `${realCourses.length} ${fr ? 'cours actifs' : 'active'}` : undefined}
              k={k} isV2={isV2}
            />
            {!realCourses.length ? (
              <div style={{ fontSize: 13, color: k.textMuted, padding: '12px 0', lineHeight: 1.5 }}>
                {fr
                  ? 'Aucun cours pour l\'instant. Sélectionne des documents dans Chat IA pour commencer.'
                  : 'No courses yet. Select library documents in AI Chat to get started.'}
              </div>
            ) : realCourses.map((c, i) => {
              const pctDisplay = c.pct != null ? c.pct : null;
              const mt = pctDisplay != null ? masteryTheme(pctDisplay) : null;
              return (
                <div key={c.name} style={{
                  padding: '14px 0', borderTop: i ? `1px solid ${k.border}` : 'none',
                  display: 'grid', gridTemplateColumns: '1fr auto', gap: 16, alignItems: 'center',
                }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <span style={{ fontSize: 14, fontWeight: 600 }}>{c.name}</span>
                      {mt && (
                        <span style={{ fontSize: 10, fontWeight: 600, color: mt.fg, background: mt.bg, padding: '2px 7px', borderRadius: 6, border: `1px solid ${mt.bd}` }}>{mt.label}</span>
                      )}
                    </div>
                    {pctDisplay != null ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <ProgressBar pct={pctDisplay} />
                        <span style={{ fontSize: 14, fontWeight: 700, color: mt?.fg, width: 36 }}>{pctDisplay}%</span>
                      </div>
                    ) : (
                      <div style={{ fontSize: 12, color: k.textFaint, fontStyle: 'italic' }}>
                        {fr ? 'Pas encore de données de maîtrise' : 'No mastery data yet'}
                      </div>
                    )}
                    {c.docCount != null && (
                      <div style={{ marginTop: 5, fontSize: 11, color: k.textFaint }}>
                        {c.docCount} {fr ? 'document(s)' : 'document(s)'}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </Card>
        </div>

        {/* Blocks C + D + E */}
        <div className="kp-hub-grid-2-1" style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20 }}>
          <WeaknessConceptsPanel
            concepts={weaknessConcepts}
            loading={weaknessLoading}
            k={k}
            isV2={isV2}
            fr={fr}
            title={fr ? 'Écarts à travailler' : 'Gaps to work on'}
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <OrchestratorRecommendationCard
              recommendation={orchestratorRec}
              loading={orchestratorLoading}
              priorities={displayPriorities}
              onStartChat={onStartChat}
              k={k}
              isV2={isV2}
              fr={fr}
            />

            {interleaved?.label && (
              <Card k={k} isV2={isV2}>
                <SectionHeader icon={Icons.Pulse} title={fr ? 'Session entrelacée recommandée' : 'Recommended interleaved session'} k={k} isV2={isV2} />
                <div style={{
                  padding: '12px 14px', borderRadius: 12,
                  background: isV2 ? k.surfaceAlt : '#F5F3FF',
                  border: `1px solid ${isV2 ? k.border : '#DDD6FE'}`,
                }}>
                  <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>{interleaved.label}</div>
                  <div style={{ fontSize: 12, color: k.textMuted, marginBottom: 10 }}>
                    {fr ? 'Lien faible détecté — entraîne la connexion entre ces deux idées.' : 'Weak link detected — practice connecting these two ideas.'}
                    {interleaved.mastery != null && ` · ${Math.round(interleaved.mastery * 100)}%`}
                  </div>
                  <Button variant="primary" size="sm" icon={Icons.Play} onClick={onStartChat} k={k} isV2={isV2}>
                    {fr ? 'Lancer la session' : 'Start session'}
                  </Button>
                </div>
              </Card>
            )}

            <Card k={k} isV2={isV2}>
              <SectionHeader icon={Icons.Clock} title={fr ? 'Rappels programmés' : 'Scheduled reviews'} k={k} isV2={isV2} />
              <MemoryTimeline reviews={reviews} k={k} isV2={isV2} fr={fr} />
            </Card>

            <Card k={k} isV2={isV2}>
              <SectionHeader icon={Icons.Sparkle} title={fr ? 'Priorités du jour' : 'Today\'s priorities'} k={k} isV2={isV2} />
              {!displayPriorities.length ? (
                <div style={{ fontSize: 13, color: k.textMuted, padding: '8px 0' }}>
                  {fr ? 'Aucune priorité calculée pour l\'instant.' : 'No computed priorities yet.'}
                </div>
              ) : displayPriorities.slice(0, 3).map((p, i) => {
                const pt = PRIORITY_THEME[p.priority] || PRIORITY_THEME.medium;
                return (
                  <div key={p.notion} style={{
                    display: 'flex', gap: 12, padding: '11px 12px', borderRadius: 12,
                    background: isV2 ? k.surfaceAlt : '#fafafa', border: `1px solid ${k.border}`,
                    alignItems: 'flex-start', marginBottom: 8,
                  }}>
                    <div style={{
                      width: 28, height: 28, borderRadius: 8, background: pt.bg, border: `1px solid ${pt.bd}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 12, color: pt.fg,
                    }}>{i + 1}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 3 }}>{p.notion}</div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <span style={{ fontSize: 10, fontWeight: 600, color: pt.fg, background: pt.bg, padding: '2px 6px', borderRadius: 5, border: `1px solid ${pt.bd}` }}>{pt.label}</span>
                        <span style={{ fontSize: 11, color: k.textFaint, display: 'flex', alignItems: 'center', gap: 3 }}>
                          <Icons.Clock size={11} />{p.time} min
                        </span>
                      </div>
                    </div>
                    <button type="button" onClick={onStartChat} style={{
                      width: 28, height: 28, borderRadius: 8, background: isV2 ? k.surface : '#fff',
                      border: `1px solid ${k.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                    }}>
                      <Icons.Arrow size={14} />
                    </button>
                  </div>
                );
              })}
            </Card>
          </div>
        </div>

        {/* Row 4: Notions only — chat history hidden (no hub history API) */}
        <div className="kp-hub-grid-1-1" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 20 }}>
          <Card k={k} isV2={isV2}>
            <SectionHeader icon={Icons.Sheet} title={fr ? 'Notions prioritaires' : 'Priority concepts'}
              badge={displayPriorities.length ? `${displayPriorities.length} ${fr ? 'notions' : 'concepts'}` : undefined}
              k={k} isV2={isV2} />
            {!displayPriorities.length ? (
              <div style={{ fontSize: 13, color: k.textMuted, padding: '8px 0' }}>
                {fr ? 'Aucune notion prioritaire pour l\'instant.' : 'No priority concepts yet.'}
              </div>
            ) : displayPriorities.map((p, i) => {
              const pt = PRIORITY_THEME[p.priority] || PRIORITY_THEME.medium;
              return (
                <div key={p.notion} style={{
                  display: 'flex', alignItems: 'center', gap: 14, padding: '11px 0',
                  borderTop: i ? `1px solid ${k.border}` : 'none',
                }}>
                  <span style={{
                    width: 22, height: 22, borderRadius: 7, background: pt.bg, border: `1px solid ${pt.bd}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 11, color: pt.fg,
                  }}>{i + 1}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.notion}</div>
                    <div style={{ fontSize: 11, color: k.textMuted }}>{p.course} · {p.errors} {fr ? 'erreur(s)' : 'error(s)'}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 11, color: k.textMuted, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Icons.Clock size={12} />{p.time} min
                    </span>
                    <button type="button" onClick={onStartChat} style={{
                      fontSize: 11, fontWeight: 600, color: k.primary, background: k.primarySoft,
                      border: `1px solid ${k.border}`, padding: '4px 9px', borderRadius: 7, cursor: 'pointer', fontFamily: 'inherit',
                    }}>{fr ? 'Réviser' : 'Review'}</button>
                  </div>
                </div>
              );
            })}
          </Card>
        </div>

        <div style={{ height: 20 }} />
      </div>
    </div>
  );
}
