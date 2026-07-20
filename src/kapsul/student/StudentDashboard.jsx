import { useState, useEffect, useMemo, useCallback } from 'react';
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
import { getStudentLibrary, listLibrarySessions, selectLibrarySession } from '../chat-mvp/api.js';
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
import { useOrchestratorRecommendation } from './useOrchestratorRecommendation.jsx';
import { OrchestratorRecommendationCard } from './OrchestratorRecommendationCard.jsx';
import { MemoryTimelineGrid } from './MemoryTimelineGrid.jsx';
import { formatDate } from '../i18n/formatters.js';
import { formatUpcomingReview } from '../i18n/relativeDates.js';
import { useHelperTips } from '../onboarding/HelperTipsContext.jsx';
import { HubFirstRunGuide } from './HubFirstRunGuide.jsx';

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

function formatSessionDate(iso, locale) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    return formatDate(d, locale, { hour: '2-digit', minute: '2-digit' });
  }
  return formatDate(d, locale, { weekday: 'short', day: 'numeric', month: 'short' });
}

function HubMiniStat({ icon: IconComp, value, label, color, bg, k, isV2 }) {
  return (
    <div style={{
      padding: '10px 12px',
      background: isV2 ? k.surfaceAlt : bg,
      borderRadius: 10,
      border: `1px solid ${color}20`,
      textAlign: 'center',
    }}>
      <IconComp size={14} style={{ color }} />
      <div style={{
        fontWeight: 900, fontSize: 17, letterSpacing: '-0.02em',
        color: k.text, lineHeight: 1.2, marginTop: 3,
      }}>
        {value}
      </div>
      <div style={{
        fontSize: 9, fontWeight: 600, color: k.textMuted,
        lineHeight: 1.3, marginTop: 1,
      }}>
        {label}
      </div>
    </div>
  );
}

export function StudentDashboard({ sessionId, onStartChat, onOpenCalendar, k, isV2 }) {
  const { lang, t, setScreen } = useKapsul();
  const { t: th } = useTranslation('hub');
  const { user } = useAuth();
  const { showTip } = useHelperTips();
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
  const [recentSessions, setRecentSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [briefingLoaded, setBriefingLoaded] = useState(false);

  useEffect(() => {
    showTip('tip_hub_first_visit');
  }, [showTip]);

  useEffect(() => {
    let cancelled = false;
    getStudentLibrary()
      .then((res) => { if (!cancelled) setLibraryDocs(res?.documents || []); })
      .catch(() => { if (!cancelled) setLibraryDocs([]); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setSessionsLoading(true);
    listLibrarySessions()
      .then((data) => {
        if (!cancelled) {
          setRecentSessions(Array.isArray(data?.sessions) ? data.sessions.slice(0, 5) : []);
        }
      })
      .catch(() => { if (!cancelled) setRecentSessions([]); })
      .finally(() => { if (!cancelled) setSessionsLoading(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!sessionId) {
      setBriefing('');
      setBriefingLoaded(!learningLoading);
      setLoading(learningLoading);
      return () => { cancelled = true; };
    }
    setLoading(true);
    setBriefingLoaded(false);
    fetchBriefing(sessionId, lang).then((brief) => {
      if (cancelled) return;
      if (brief) setBriefing(brief.briefing || '');
      setBriefingLoaded(true);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [sessionId, lang, learningLoading]);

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

  const hasAnySubjectMastery = useMemo(() => {
    const fromState = (state.subjects || []).some((s) => {
      const m = s.mastery ?? s.mastery_pct;
      return m != null && Number(m) > 0;
    });
    const fromCards = realSubjects.some((s) => {
      const pct = s.masteryDisplay?.masteryPct;
      return pct != null && pct > 0;
    });
    return fromState || fromCards;
  }, [state.subjects, realSubjects]);

  const showHubFirstRunGuide = !loading && !learningLoading
    && globalEventCount === 0
    && !hasMasteryData
    && !hasAnySubjectMastery
    && globalMasteryDisplay.phase === 'no_events'
    && (reviews || []).length === 0;

  const displayPriorities = (state.daily_priorities || []).slice(0, 5).map((c, i) => ({
    notion: c.notion || c.concept,
    course: c.course,
    priority: c.priority || (c.priority_score >= 5 ? 'high' : c.priority_score >= 2 ? 'medium' : 'low'),
    time: c.time || 10 + i * 2,
    errors: c.errors || 0,
    examIn: c.examIn ?? c.exam_in ?? null,
  }));

  const interleaved = state.interleaved_recommendation;

  const ringPct = globalMasteryDisplay.masteryPct;
  const ringEmptyLabel = globalMasteryDisplay.phase === 'below_gate'
    ? t.masteryUnlockProgress
      .replace('{count}', String(globalMasteryDisplay.eventCount))
      .replace('{total}', String(globalMasteryDisplay.displayMinEvents))
    : globalMasteryDisplay.phase === 'fetch_failed'
      ? t.learningSourceFetchFailed.replace(' ', '\n')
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

  const recallPct = kpis.recall_rate != null
    ? Math.round(kpis.recall_rate * (kpis.recall_rate <= 1 ? 100 : 1))
    : null;

  const miniStats = useMemo(() => {
    const items = [];
    if (recallPct != null) {
      items.push({
        key: 'recall',
        v: `${recallPct}%`,
        l: th('kpiRecallRate'),
        ic: Icons.Pulse,
        c: '#06b6d4',
        bg: '#ecfeff',
      });
    }
    if (kpis.next_deadline_days != null) {
      items.push({
        key: 'deadline',
        v: fr ? `${kpis.next_deadline_days}j` : `${kpis.next_deadline_days}d`,
        l: th('kpiNextDeadline'),
        ic: Icons.Calendar,
        c: '#dc2626',
        bg: '#fef2f2',
      });
    }
    if (kpis.mastered_concepts != null) {
      items.push({
        key: 'mastered',
        v: String(kpis.mastered_concepts),
        l: th('kpiMasteredCount'),
        ic: Icons.Check,
        c: '#059669',
        bg: '#ecfdf5',
      });
    }
    return items;
  }, [recallPct, kpis.next_deadline_days, kpis.mastered_concepts, fr, th]);

  const hubReminders = useMemo(() => {
    const items = [];
    const today = new Date().toISOString().slice(0, 10);
    const upcoming = [...(reviews || [])]
      .filter((r) => (r.scheduled_for || '').slice(0, 10) >= today)
      .sort((a, b) => String(a.scheduled_for).localeCompare(String(b.scheduled_for)))
      .slice(0, 3);

    for (const r of upcoming) {
      const when = formatUpcomingReview(r.scheduled_for, locale);
      const concept = r.concept_name || r.concept_id || '';
      items.push({
        id: `review-${r.id || concept}`,
        icon: Icons.Calendar,
        color: '#9333ea',
        bg: isV2 ? k.surfaceAlt : '#faf5ff',
        bd: '#e9d5ff',
        text: concept
          ? `${concept} — ${when?.label || ''}`
          : (when?.label || th('scheduledReviews')),
        onAction: onStartChat,
        actionLabel: th('reviewCta'),
      });
    }

    if (interleaved?.label) {
      items.push({
        id: 'interleaved',
        icon: Icons.Pulse,
        color: '#2563eb',
        bg: isV2 ? k.surfaceAlt : '#eff6ff',
        bd: '#bfdbfe',
        text: interleaved.label,
        onAction: onStartChat,
        actionLabel: th('startSession'),
      });
    }

    return items.slice(0, 3);
  }, [reviews, interleaved, locale, th, onStartChat, isV2, k.surfaceAlt]);

  const openConversation = useCallback((sessionIdToOpen) => {
    selectLibrarySession(sessionIdToOpen);
    setScreen('chat');
  }, [setScreen]);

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
      flex: 1, overflowY: 'auto', padding: '24px 20px', ...bgStyle,
      fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>

        <HubFirstRunGuide
          visible={showHubFirstRunGuide}
          k={k}
          isV2={isV2}
          onOpenChat={onStartChat}
          onOpenSubjects={() => setScreen('matieres')}
        />

        {/* ROW 1 — Greeting cockpit */}
        <Card k={k} isV2={isV2} style={{ position: 'relative', overflow: 'hidden', borderRadius: 20, padding: '22px 26px' }}>
          {!isV2 && (
            <div style={{
              position: 'absolute', top: -60, right: -60, width: 260, height: 260,
              background: 'radial-gradient(circle,rgba(37,99,235,0.07),transparent 65%)', pointerEvents: 'none',
            }} />
          )}
          <div style={{
            display: 'grid',
            gridTemplateColumns: miniStats.length ? 'auto 1fr auto' : 'auto 1fr',
            gap: 24,
            alignItems: 'center',
            position: 'relative',
            zIndex: 1,
          }}>
            {/* Left: ring + greeting + CTAs */}
            <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
              <div data-tour="mastery-ring">
                {globalMasteryDisplay.phase === 'fetch_failed' && ringPct == null ? (
                  <div style={{
                    width: 100, height: 100, borderRadius: '50%',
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
                  <ScoreRing pct={ringPct} size={100} k={k} isV2={isV2} emptyLabel={ringEmptyLabel} />
                )}
              </div>
              <div>
                <div className="kp-eyebrow" style={{ marginBottom: 3, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{
                    fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
                    letterSpacing: '0.08em', color: k.textFaint,
                  }}>
                    {formatDate(new Date(), locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                  </span>
                  <Pill
                    tone={state.source === 'computed' ? 'green' : (isFetchFailed ? 'amber' : 'slate')}
                    k={k}
                    isV2={isV2}
                  >
                    {sourceLabel}
                  </Pill>
                </div>
                <h1 style={{ margin: '0 0 10px', fontWeight: 800, fontSize: 21, letterSpacing: '-0.02em' }}>
                  {th('helloName', { name: '' }).trim()}{' '}
                  <span style={{
                    background: 'linear-gradient(90deg,#2563eb,#06b6d4,#f97316)',
                    WebkitBackgroundClip: 'text',
                    backgroundClip: 'text',
                    color: 'transparent',
                  }}>
                    {studentName}
                  </span>
                </h1>
                {briefing ? (
                  <p
                    style={{ margin: '0 0 10px', fontSize: 12, color: k.textMuted, lineHeight: 1.5, maxWidth: 420 }}
                    dangerouslySetInnerHTML={{ __html: briefing }}
                  />
                ) : sessionId && briefingLoaded ? (
                  <p style={{ margin: '0 0 10px', fontSize: 12, color: k.textMuted, lineHeight: 1.5, maxWidth: 420 }}>
                    {th('briefingEmpty')}
                  </p>
                ) : null}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <span data-tour="revision-cta" style={{ display: 'inline-flex' }}>
                    <Button variant="dark" icon={Icons.Play} onClick={onStartChat} k={k} isV2={isV2}>
                      {th('startMySession')}
                    </Button>
                  </span>
                  <Button
                    variant="secondary"
                    icon={Icons.Pulse}
                    onClick={() => setScreen('analytics')}
                    k={k}
                    isV2={isV2}
                  >
                    {th('progressBtn')}
                  </Button>
                </div>
              </div>
            </div>

            {/* Center: cognitive load + ZPD */}
            <div style={{
              display: 'flex', flexDirection: 'column', gap: 9,
              padding: '0 20px',
              borderLeft: `1px solid ${k.border}`,
              borderRight: miniStats.length ? `1px solid ${k.border}` : 'none',
            }}>
              {showCognitiveLoad ? (
                <CognitiveLoadMeter level={state.cognitive_load} k={k} isV2={isV2} fr={fr} />
              ) : (
                <div style={{ fontSize: 11, color: k.textFaint, fontStyle: 'italic' }}>
                  {isFetchFailed && !isStale
                    ? t.learningFetchFailed
                    : th('cognitiveLoadLabel', { status: t.learningNoActivityYet.toLowerCase() })}
                </div>
              )}
              {showZpd ? (
                <ZPDStatus state={state.zpd_state} k={k} fr={fr} />
              ) : !(isFetchFailed && !isStale) && (
                <div style={{ fontSize: 11, color: k.textFaint, fontStyle: 'italic' }}>
                  {th('zpdLabel', { status: t.learningNoActivityYet.toLowerCase() })}
                </div>
              )}
            </div>

            {/* Right: 2×2 mini stats (max 3 — no flow metric) */}
            {miniStats.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, minWidth: 180 }}>
                {miniStats.map((item) => (
                  <HubMiniStat
                    key={item.key}
                    icon={item.ic}
                    value={item.v}
                    label={item.l}
                    color={item.c}
                    bg={item.bg}
                    k={k}
                    isV2={isV2}
                  />
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* ROW 2 — Upcoming reviews timeline */}
        <Card k={k} isV2={isV2} padding={18}>
          <SectionHeader
            icon={Icons.Calendar}
            title={th('upcomingReviewsTitle')}
            k={k}
            isV2={isV2}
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

        {/* ROW 3 — Subjects + priorities */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.5fr) minmax(260px, 1fr)', gap: 16 }}>
          <Card k={k} isV2={isV2}>
            <SectionHeader
              icon={Icons.Pulse}
              title={th('mySubjects')}
              badge={realSubjects.length ? th('activeCourses', { count: realSubjects.length }) : undefined}
              k={k}
              isV2={isV2}
              right={realSubjects.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setScreen('matieres')}
                  style={{
                    fontSize: 12, color: k.primary, fontWeight: 600,
                    background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit',
                  }}
                >
                  {th('viewAll')} →
                </button>
              ) : null}
            />
            {!realSubjects.length ? (
              <div style={{ fontSize: 13, color: k.textMuted, padding: '12px 0', lineHeight: 1.5 }}>
                {th('noCoursesYet')}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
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

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Card k={k} isV2={isV2}>
              <SectionHeader icon={Icons.Sparkle} title={th('todayPriorities')} k={k} isV2={isV2} />

              <OrchestratorRecommendationCard
                recommendation={orchestratorRec}
                loading={orchestratorLoading}
                priorities={displayPriorities}
                onStartChat={onStartChat}
                k={k}
                isV2={isV2}
                fr={fr}
                embedded
              />

              {interleaved?.label && (
                <div style={{
                  padding: '10px 12px', borderRadius: 11, marginBottom: 8,
                  background: isV2 ? k.surfaceAlt : 'linear-gradient(135deg,#EFF6FF,#F0FDF4)',
                  border: `1px solid ${isV2 ? k.border : '#BFDBFE'}`,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}>
                    <Icons.Pulse size={13} style={{ color: k.primary }} />
                    <span style={{ fontSize: 11, fontWeight: 700, color: k.primary }}>
                      {th('interleavedSession')}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: k.textMuted, marginBottom: 8, lineHeight: 1.45 }}>
                    {interleaved.label}
                  </div>
                  <Button variant="primary" size="sm" icon={Icons.Play} onClick={onStartChat} k={k} isV2={isV2}>
                    {th('startSession')}
                  </Button>
                </div>
              )}

              {!displayPriorities.length ? (
                <div style={{ fontSize: 13, color: k.textMuted, padding: '8px 0' }}>
                  {th('noPrioritiesYet')}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {displayPriorities.slice(0, 5).map((p, i) => {
                    const pt = PRIORITY_THEME_KEYS[p.priority] || PRIORITY_THEME_KEYS.medium;
                    return (
                      <div key={p.notion} style={{
                        display: 'flex', gap: 10, padding: '10px 11px', borderRadius: 11,
                        background: isV2 ? k.surfaceAlt : '#fafafa',
                        border: `1px solid ${k.border}`, alignItems: 'center',
                      }}>
                        <div style={{
                          width: 24, height: 24, borderRadius: 7,
                          background: pt.bg, border: `1px solid ${pt.bd}`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontWeight: 900, fontSize: 11, color: pt.fg, flexShrink: 0,
                        }}>
                          {i + 1}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{
                            fontSize: 12, fontWeight: 600, color: k.text,
                            lineHeight: 1.3, marginBottom: 2,
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                          }}>
                            {p.notion}
                          </div>
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                            <span style={{
                              fontSize: 10, color: k.textFaint,
                              display: 'flex', alignItems: 'center', gap: 3,
                            }}>
                              <Icons.Clock size={10} />
                              {p.time} min
                            </span>
                            {p.examIn != null && p.examIn <= 7 && (
                              <span style={{
                                fontSize: 10, color: '#9333ea', fontWeight: 600,
                                background: '#faf5ff', padding: '1px 6px', borderRadius: 5,
                              }}>
                                {th('quizExamBadge', { days: p.examIn })}
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={onStartChat}
                          className="kapsul-touch-target"
                          style={{
                            width: 26, height: 26, borderRadius: 7,
                            background: isV2 ? k.surface : '#fff',
                            border: `1px solid ${k.border}`,
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            cursor: 'pointer', padding: 0, flexShrink: 0,
                          }}
                        >
                          <Icons.Arrow size={13} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* TODO: weekly progress card omitted — needs GET /api/student/weekly-progress endpoint */}
          </div>
        </div>

        {/* ROW 4 — Reminders + recent conversations */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
          <Card k={k} isV2={isV2}>
            <SectionHeader
              icon={Icons.Bell}
              title={th('remindersTitle')}
              badge={hubReminders.length ? String(hubReminders.length) : undefined}
              k={k}
              isV2={isV2}
            />
            {!hubReminders.length ? (
              <div style={{ fontSize: 13, color: k.textMuted, padding: '8px 0', fontStyle: 'italic' }}>
                {th('noRemindersYet')}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {hubReminders.map((n) => {
                  const IconC = n.icon;
                  return (
                    <div
                      key={n.id}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 10,
                        padding: '10px 12px', borderRadius: 10,
                        background: n.bg, border: `1px solid ${n.bd}`,
                      }}
                    >
                      <div style={{
                        width: 28, height: 28, borderRadius: 8,
                        background: isV2 ? k.surface : '#fff',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                      }}>
                        <IconC size={14} style={{ color: n.color }} />
                      </div>
                      <span style={{ flex: 1, fontSize: 12, color: k.text, lineHeight: 1.4 }}>{n.text}</span>
                      {n.actionLabel && n.onAction && (
                        <button
                          type="button"
                          onClick={n.onAction}
                          style={{
                            fontSize: 11, fontWeight: 600, color: n.color,
                            background: isV2 ? k.surface : '#fff',
                            border: `1px solid ${n.bd}`,
                            padding: '4px 10px', borderRadius: 7,
                            fontFamily: 'inherit', cursor: 'pointer', flexShrink: 0,
                          }}
                        >
                          {n.actionLabel}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card k={k} isV2={isV2}>
            <SectionHeader icon={Icons.Sheet} title={th('recentConversationsTitle')} k={k} isV2={isV2} />
            {sessionsLoading ? (
              <div style={{ fontSize: 12, color: k.textMuted, padding: '8px 0' }}>{th('orchestratorLoading')}</div>
            ) : !recentSessions.length ? (
              <div style={{ fontSize: 13, color: k.textMuted, padding: '8px 0', fontStyle: 'italic' }}>
                {th('noRecentConversations')}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {recentSessions.map((s, i) => {
                  const title = s.display_name || s.title || 'Chat';
                  const dateLabel = formatSessionDate(s.last_message_at || s.updated_at, locale);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => openConversation(s.id)}
                      style={{
                        display: 'flex', gap: 10, padding: '11px 0',
                        cursor: 'pointer', background: 'none', border: 'none',
                        borderTop: i ? `1px solid ${k.border}` : 'none',
                        fontFamily: 'inherit', textAlign: 'left', width: '100%',
                        transition: 'padding-left 150ms',
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.paddingLeft = '5px'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.paddingLeft = '0'; }}
                    >
                      <div style={{
                        width: 32, height: 32, borderRadius: 9, flexShrink: 0,
                        background: isV2 ? k.surfaceAlt : '#f8faff',
                        border: `1px solid ${isV2 ? k.border : '#dbeafe'}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        <Icons.Sheet size={14} style={{ color: k.primary }} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                          marginBottom: 2, gap: 8,
                        }}>
                          <span style={{
                            fontSize: 13, fontWeight: 600, color: k.text,
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                          }}>
                            {title}
                          </span>
                          {dateLabel && (
                            <span style={{ fontSize: 10, color: k.textFaint, flexShrink: 0 }}>{dateLabel}</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setScreen('chat')}
                  style={{
                    marginTop: 10, width: '100%', padding: '9px', borderRadius: 10,
                    border: `1px dashed ${k.border}`, background: 'transparent', color: k.primary,
                    fontWeight: 600, fontSize: 13, fontFamily: 'inherit', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                  }}
                >
                  <Icons.Plus size={14} />
                  {th('newConversation')}
                </button>
              </div>
            )}
          </Card>
        </div>

        <div style={{ height: 16 }} />
      </div>
    </div>
  );
}
