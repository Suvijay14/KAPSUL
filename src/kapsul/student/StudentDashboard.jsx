import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { KapsulIcons as Icons } from '../icons.jsx';
import {
  Card, Button, ScoreRing, Pill,
  SectionHeader,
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
import { buildRealSubjectCards } from './subjectCourses.js';
import { HubSubjectCard } from './HubSubjectCard.jsx';
import {
  courseEventTotal,
  deriveCardMasteryDisplay,
  deriveMasteryDisplayState,
  DISPLAY_MIN_MASTERY_EVENTS,
} from './masteryDisplayPolicy.js';
import { ScheduledReviewsPopover } from './ScheduledReviewsPopover.jsx';
import { useOrchestratorRecommendation } from './useOrchestratorRecommendation.jsx';
import { OrchestratorRecommendationCard } from './OrchestratorRecommendationCard.jsx';
import { useWeaknessEvidence } from './useWeaknessEvidence.jsx';
import { WeaknessConceptsPanel } from './WeaknessConceptsPanel.jsx';
import { MemoryTimelineGrid } from './MemoryTimelineGrid.jsx';
import { formatDate } from '../i18n/formatters.js';

const PRIORITY_THEME_KEYS = {
  high: { bg: '#fef2f2', bd: '#fca5a5', fg: '#dc2626', labelKey: 'priorityHigh' },
  medium: { bg: '#fff7ed', bd: '#fdba74', fg: '#ea580c', labelKey: 'priorityMedium' },
  low: { bg: '#f0fdf4', bd: '#86efac', fg: '#16a34a', labelKey: 'priorityLow' },
};

const BASE = import.meta.env.VITE_API_BASE ?? '';

async function fetchBriefing(sessionId, lang = 'fr') {
  try {
    const payloadLang = lang === 'en' ? 'en' : 'fr';
    const res = await fetch(`${BASE}/api/student/morning-briefing/${sessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lang: payloadLang }),
    });
    if (!res.ok) return null;
    return res.json();
  } catch { return null; }
}

export function StudentDashboard({ sessionId, onStartChat, onOpenCalendar, k, isV2 }) {
  const { lang, t } = useKapsul();
  const { t: th } = useTranslation('hub');
  const { user } = useAuth();
  const { demoMode } = useDemoMode();
  const {
    state: learningState,
    reviews,
    loading: learningLoading,
    hasMasteryData,
    isComputed,
    isFetchFailed,
    isStale,
    reload,
  } = useLearningState();
  const fr = lang === 'fr';

  if (demoMode) {
    return <DemoHubView onStartChat={onStartChat} k={k} isV2={isV2} />;
  }

  const [briefing, setBriefing] = useState('');
  const [libraryDocs, setLibraryDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reviewsPopoverOpen, setReviewsPopoverOpen] = useState(false);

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
    fetchBriefing(sessionId, lang).then((brief) => {
      if (cancelled) return;
      if (brief) setBriefing(brief.briefing || '');
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [sessionId, lang]);

  useEffect(() => {
    if (!sessionId) setLoading(learningLoading);
  }, [sessionId, learningLoading]);

  const state = learningState || FALLBACK_LEARNING_STATE;
  const kpis = state.kpis || {};
  const defaultsUsed = state.defaults_used || {};

  const realSubjects = useMemo(
    () => buildRealSubjectCards(libraryDocs, state.subjects).map((subject) => ({
      ...subject,
      masteryDisplay: deriveCardMasteryDisplay(subject),
    })),
    [libraryDocs, state.subjects],
  );

  const globalEventCount = state.learning_events_count
    ?? courseEventTotal(state.concept_mastery || []);
  const globalMasteryDisplay = deriveMasteryDisplayState({
    overallMastery: state.overall_mastery,
    eventCount: globalEventCount,
    displayMinEvents: state.display_min_mastery_events ?? DISPLAY_MIN_MASTERY_EVENTS,
    isFetchFailed,
    isStale,
  });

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

  const ringPct = globalMasteryDisplay.masteryPct;
  const ringEmptyLabel = globalMasteryDisplay.phase === 'below_gate'
    ? t.masteryUnlockProgress
      .replace('{count}', String(globalMasteryDisplay.eventCount))
      .replace('{total}', String(globalMasteryDisplay.displayMinEvents))
    : t.learningNoActivityYet.replace(' ', '\n');

  const showCognitiveLoad = (isComputed || isStale) && !defaultsUsed.cognitive_load
    && state.cognitive_load != null;
  const showZpd = (isComputed || isStale) && !defaultsUsed.zpd_state
    && state.zpd_state != null;

  const sourceLabel = state.source === 'computed'
    ? t.learningSourceComputed
    : state.source === 'fetch_failed'
      ? (isStale ? t.learningStaleIndicator : t.learningSourceFetchFailed)
      : state.source === 'no_data_yet'
        ? t.learningSourceNoData
        : t.learningSourceNoData;

  const locale = lang === 'fr' ? 'fr' : 'en';
  const studentName = user?.full_name?.split(' ')[0] || th('helloFallbackName');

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
              {globalMasteryDisplay.phase === 'fetch_failed' && ringPct == null ? (
                <div style={{
                  width: 120, height: 120, borderRadius: '50%',
                  border: `2px dashed ${k.border}`,
                  display: 'flex', flexDirection: 'column', alignItems: 'center',
                  justifyContent: 'center', gap: 6, padding: 8, textAlign: 'center',
                }}>
                  <span style={{ fontSize: 10, color: k.textMuted, lineHeight: 1.3 }}>
                    {t.learningFetchFailed}
                  </span>
                  <button
                    type="button"
                    onClick={() => reload()}
                    style={{
                      fontSize: 11, fontWeight: 700, color: k.primary, background: 'none',
                      border: 'none', cursor: 'pointer', fontFamily: 'inherit',
                    }}
                  >
                    {t.learningFetchFailedRetry}
                  </button>
                </div>
              ) : (
                <ScoreRing pct={ringPct} size={120} k={k} isV2={isV2} emptyLabel={ringEmptyLabel} />
              )}
            </div>
            <div style={{ flex: 1, minWidth: 260 }}>
              <div className="kp-eyebrow" style={{ marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span>{formatDate(new Date(), locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
                <Pill
                  tone={state.source === 'computed' ? 'green' : (isFetchFailed ? 'amber' : 'slate')}
                  k={k}
                  isV2={isV2}
                >
                  {sourceLabel}
                </Pill>
              </div>
              <h1 style={{ margin: '0 0 6px', fontWeight: 800, fontSize: 28, letterSpacing: '-0.02em' }}>
                {th('helloName', { name: '' }).trim()}{' '}
                <span style={{
                  background: 'linear-gradient(90deg,#2563eb,#06b6d4,#f97316)',
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  color: 'transparent',
                }}
                >
                  {studentName}
                </span>
              </h1>
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 14 }}>
                {showCognitiveLoad ? (
                  <CognitiveLoadMeter level={state.cognitive_load} k={k} isV2={isV2} fr={fr} />
                ) : isFetchFailed && !isStale ? (
                  <div style={{ fontSize: 11, color: k.textMuted }}>
                    {t.learningFetchFailed}
                  </div>
                ) : (
                  <div style={{ fontSize: 11, color: k.textFaint, fontStyle: 'italic' }}>
                    {th('cognitiveLoadLabel', { status: t.learningNoActivityYet.toLowerCase() })}
                  </div>
                )}
                {showZpd ? (
                  <ZPDStatus state={state.zpd_state} k={k} fr={fr} />
                ) : isFetchFailed && !isStale ? null : (
                  <div style={{ fontSize: 11, color: k.textFaint, fontStyle: 'italic' }}>
                    {th('zpdLabel', { status: t.learningNoActivityYet.toLowerCase() })}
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
                  {th('briefingEmpty')}
                </p>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span data-tour="revision-cta" style={{ display: 'inline-flex' }}>
                  <Button variant="dark" icon={Icons.Play} onClick={onStartChat} k={k} isV2={isV2}>
                    {th('startRevisionSession')}
                  </Button>
                </span>
              </div>
            </div>
            <div className="kp-hub-kpis" style={{ display: 'flex', gap: 12, flexShrink: 0 }}>
              {[
                { v: String(kpis.quizzes_done ?? 0), l: th('kpiQuizzesDone'), ic: Icons.Check, c: '#2563eb', bg: '#eff6ff' },
                { v: String(kpis.mastered_concepts ?? 0), l: th('kpiConceptsMastered'), ic: Icons.Check, c: '#059669', bg: '#ecfdf5' },
                { v: String(kpis.to_review ?? 0), l: th('kpiToReview'), ic: Icons.Bell, c: '#ea580c', bg: '#fff7ed' },
                kpis.next_deadline_days != null
                  ? { v: String(kpis.next_deadline_days), l: th('kpiDaysToDeadline'), ic: Icons.Clock, c: '#9333ea', bg: '#faf5ff' }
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
            <SectionHeader icon={Icons.Pulse} title={th('myCourses')}
              badge={realSubjects.length ? th('activeCourses', { count: realSubjects.length }) : undefined}
              k={k} isV2={isV2}
            />
            {!realSubjects.length ? (
              <div style={{ fontSize: 13, color: k.textMuted, padding: '12px 0', lineHeight: 1.5 }}>
                {th('noCoursesYet')}
              </div>
            ) : (
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                gap: 10,
              }}>
                {realSubjects.map((subject) => (
                  <HubSubjectCard
                    key={subject.courseId || subject.name}
                    subject={subject}
                    k={k}
                    isV2={isV2}
                    fr={fr}
                    t={t}
                    onStartChat={onStartChat}
                  />
                ))}
              </div>
            )}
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
            title={th('gapsToWorkOn')}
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
                <SectionHeader icon={Icons.Pulse} title={th('interleavedSession')} k={k} isV2={isV2} />
                <div style={{
                  padding: '12px 14px', borderRadius: 12,
                  background: isV2 ? k.surfaceAlt : '#F5F3FF',
                  border: `1px solid ${isV2 ? k.border : '#DDD6FE'}`,
                }}>
                  <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>{interleaved.label}</div>
                  <div style={{ fontSize: 12, color: k.textMuted, marginBottom: 10 }}>
                    {th('weakLinkHint')}
                    {interleaved.mastery != null && th('interleavedMasterySuffix', { pct: Math.round(interleaved.mastery * 100) })}
                  </div>
                  <Button variant="primary" size="sm" icon={Icons.Play} onClick={onStartChat} k={k} isV2={isV2}>
                    {th('startSession')}
                  </Button>
                </div>
              </Card>
            )}

            <Card k={k} isV2={isV2}>
              <SectionHeader
                icon={Icons.Clock}
                title={th('scheduledReviews')}
                k={k}
                isV2={isV2}
                right={reviews.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setReviewsPopoverOpen(true)}
                    style={{
                      fontSize: 12, color: k.primary, fontWeight: 600,
                      background: 'none', border: 'none', cursor: 'pointer',
                      fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 4,
                    }}
                  >
                    {th('viewAll')}
                    <Icons.Arrow size={11} />
                  </button>
                ) : null}
              />
              <MemoryTimelineGrid
                reviews={reviews}
                k={k}
                isV2={isV2}
                fr={fr}
                onOpenCalendar={onOpenCalendar}
                onStartChat={onStartChat}
              />
            </Card>

            <Card k={k} isV2={isV2}>
              <SectionHeader icon={Icons.Sparkle} title={th('todayPriorities')} k={k} isV2={isV2} />
              {!displayPriorities.length ? (
                <div style={{ fontSize: 13, color: k.textMuted, padding: '8px 0' }}>
                  {th('noPrioritiesYet')}
                </div>
              ) : displayPriorities.slice(0, 3).map((p, i) => {
                const pt = PRIORITY_THEME_KEYS[p.priority] || PRIORITY_THEME_KEYS.medium;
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
                        <span style={{ fontSize: 10, fontWeight: 600, color: pt.fg, background: pt.bg, padding: '2px 6px', borderRadius: 5, border: `1px solid ${pt.bd}` }}>{th(pt.labelKey)}</span>
                        <span style={{ fontSize: 11, color: k.textFaint, display: 'flex', alignItems: 'center', gap: 3 }}>
                          <Icons.Clock size={11} />{p.time} min
                        </span>
                      </div>
                    </div>
                    <button type="button" onClick={onStartChat} className="kapsul-touch-target" style={{
                      width: 44, height: 44, minWidth: 44, minHeight: 44,
                      borderRadius: 8, background: isV2 ? k.surface : '#fff',
                      border: `1px solid ${k.border}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                      padding: 0,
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
            <SectionHeader icon={Icons.Sheet} title={th('priorityConceptsTitle')}
              badge={displayPriorities.length ? th('priorityConcepts', { count: displayPriorities.length }) : undefined}
              k={k} isV2={isV2} />
            {!displayPriorities.length ? (
              <div style={{ fontSize: 13, color: k.textMuted, padding: '8px 0' }}>
                {th('noPriorityConceptsYet')}
              </div>
            ) : displayPriorities.map((p, i) => {
              const pt = PRIORITY_THEME_KEYS[p.priority] || PRIORITY_THEME_KEYS.medium;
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
                    <div style={{ fontSize: 11, color: k.textMuted }}>{p.course} · {th('errorsCount', { count: p.errors })}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 11, color: k.textMuted, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Icons.Clock size={12} />{p.time} min
                    </span>
                    <button type="button" onClick={onStartChat} style={{
                      fontSize: 11, fontWeight: 600, color: k.primary, background: k.primarySoft,
                      border: `1px solid ${k.border}`, padding: '4px 9px', borderRadius: 7, cursor: 'pointer', fontFamily: 'inherit',
                    }}>{th('reviewCta')}</button>
                  </div>
                </div>
              );
            })}
          </Card>
        </div>

        <div style={{ height: 20 }} />
      </div>

      <ScheduledReviewsPopover
        open={reviewsPopoverOpen}
        onClose={() => setReviewsPopoverOpen(false)}
        reviews={reviews}
        fr={fr}
        k={k}
        isV2={isV2}
        onStartChat={onStartChat}
        onOpenCalendar={onOpenCalendar}
      />
    </div>
  );
}
