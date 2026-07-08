import { useState, useEffect } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import {
  Card, Button, ScoreRing, ProgressBar, Pill,
  masteryTheme, SparkLine, MiniRing, SectionHeader, NotifCard,
  CognitiveLoadMeter, ZPDStatus,
} from '../primitives.jsx';
import { useKapsul } from '../shell.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useLearningState } from './useLearningState.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { DemoHubView } from '../../demo/DemoHubView.jsx';

const MOCK_COURSES = [
  { name: 'Contrôle de gestion', pct: 82, quiz: 14, trend: 'up', spark: [60, 65, 70, 72, 75, 79, 82] },
  { name: 'Finance d\'entreprise', pct: 74, quiz: 11, trend: 'flat', spark: [68, 70, 71, 73, 74, 73, 74] },
  { name: 'Marketing stratégique', pct: 68, quiz: 9, trend: 'up', spark: [52, 55, 59, 62, 64, 66, 68] },
  { name: 'Comptabilité générale', pct: 61, quiz: 8, trend: 'down', spark: [68, 67, 65, 64, 63, 62, 61] },
];

const MOCK_PRIORITIES = [
  { notion: 'Écarts sur coûts standards', course: 'Contrôle de gestion', priority: 'high', time: 15, errors: 4, examIn: 2 },
  { notion: 'Seuil de rentabilité', course: 'Contrôle de gestion', priority: 'high', time: 10, errors: 3, examIn: 2 },
  { notion: 'Coûts fixes / variables', course: 'Contrôle de gestion', priority: 'medium', time: 8, errors: 2, examIn: 5 },
  { notion: 'Structure financière', course: 'Finance d\'entreprise', priority: 'medium', time: 12, errors: 1, examIn: 7 },
  { notion: 'Matrice BCG', course: 'Marketing stratégique', priority: 'low', time: 8, errors: 1, examIn: 14 },
];

const CHAT_HISTORY = [
  { id: 1, date: 'Aujourd\'hui · 11h32', topic: 'Charge cognitive', excerpt: 'Explique-moi la théorie de Sweller…', tags: ['Psychologie cog.', 'L3'] },
  { id: 2, date: 'Hier · 19h45', topic: 'Seuil de rentabilité', excerpt: '/Quiz sur les coûts variables', tags: ['Contrôle de gestion'] },
  { id: 3, date: 'Lundi · 14h10', topic: 'Structure financière', excerpt: 'Formule du ratio d\'endettement ?', tags: ['Finance', 'Ratios'] },
];

const PRIORITY_THEME = {
  high: { bg: '#fef2f2', bd: '#fca5a5', fg: '#dc2626', label: 'Priorité élevée' },
  medium: { bg: '#fff7ed', bd: '#fdba74', fg: '#ea580c', label: 'Priorité moyenne' },
  low: { bg: '#f0fdf4', bd: '#86efac', fg: '#16a34a', label: 'Priorité faible' },
};

const BASE = import.meta.env.VITE_API_BASE ?? '';

async function fetchDashboard(sessionId) {
  try {
    const res = await fetch(`${BASE}/api/student/dashboard/${sessionId}`);
    if (!res.ok) return null;
    return res.json();
  } catch { return null; }
}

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

function TrendIcon({ direction, k }) {
  if (direction === 'up') return <Icons.Pulse size={14} style={{ color: '#059669' }} />;
  if (direction === 'down') return <Icons.Pulse size={14} style={{ color: '#dc2626', transform: 'scaleY(-1)' }} />;
  return <span style={{ color: k.textFaint, fontSize: 14 }}>—</span>;
}

const FALLBACK_LEARNING_STATE = {
  source: 'default',
  overall_mastery: 0.71,
  cognitive_load: 'moderate',
  zpd_state: 'optimal',
  kpis: {
    recall_rate: 0.74,
    mastered_concepts: 28,
    next_deadline_days: 2,
    quizzes_done: 0,
    to_review: 7,
  },
  subjects: [],
  daily_priorities: [],
  interleaved_recommendation: null,
};

export function StudentDashboard({ sessionId, onStartChat, k, isV2 }) {
  const { lang, t } = useKapsul();
  const { user } = useAuth();
  const { demoMode } = useDemoMode();
  const { state: learningState, reviews, loading: learningLoading } = useLearningState();
  const fr = lang === 'fr';

  if (demoMode) {
    return <DemoHubView onStartChat={onStartChat} k={k} isV2={isV2} />;
  }
  const [data, setData] = useState(null);
  const [briefing, setBriefing] = useState('');
  const [loading, setLoading] = useState(true);
  const [expandedError, setExpandedError] = useState(1);
  const [mockBannerDismissed, setMockBannerDismissed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!sessionId) {
      setLoading(learningLoading);
      return () => { cancelled = true; };
    }
    setLoading(true);
    Promise.all([
      fetchDashboard(sessionId),
      fetchBriefing(sessionId),
    ]).then(([dash, brief]) => {
      if (cancelled) return;
      if (dash) setData(dash);
      if (brief) setBriefing(brief.briefing || '');
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) setLoading(learningLoading);
  }, [sessionId, learningLoading]);

  const state = learningState || FALLBACK_LEARNING_STATE;

  const apiCourses = (state.subjects?.length ? state.subjects : data?.courses || []).map((c) => ({
    name: c.name,
    pct: Math.round((c.mastery ?? c.avg_mastery ?? 0.71) * ((c.mastery ?? c.avg_mastery ?? 0) <= 1 ? 100 : 1)),
    quiz: c.concept_count || c.gaps || 0,
    trend: 'flat',
    spark: [60, 62, 64, 66, 68, 70, Math.round((c.mastery ?? c.avg_mastery ?? 0.71) * 100)],
  }));
  const hasRealCourses = apiCourses.length > 0;
  const apiPriorities = (state.daily_priorities?.length ? state.daily_priorities : data?.top_concepts || []).slice(0, 5).map((c, i) => ({
    notion: c.notion || c.concept,
    course: c.course,
    priority: c.priority || (c.priority_score >= 5 ? 'high' : c.priority_score >= 2 ? 'medium' : 'low'),
    time: c.time || 10 + i * 2,
    errors: c.errors || 2,
    examIn: c.examIn || 7 - i,
  }));
  const hasRealPriorities = apiPriorities.length > 0;
  const showMockBanner = !hasRealCourses || !hasRealPriorities;

  useEffect(() => {
    if (!showMockBanner) setMockBannerDismissed(false);
  }, [showMockBanner]);

  if (loading || learningLoading) {
    return (
      <div className="kp-hub-pad" style={{ flex: 1, padding: 32, background: isV2 ? k.bg : '#fafafa', fontFamily: k.fontUI }}>
        {[120, 100, 80].map((h, i) => (
          <div key={i} style={{ height: h, background: k.border, borderRadius: 12, marginBottom: 16, opacity: 0.5 }} />
        ))}
      </div>
    );
  }

  const displayCourses = hasRealCourses ? apiCourses : MOCK_COURSES;
  const displayPriorities = hasRealPriorities ? apiPriorities : MOCK_PRIORITIES;
  const displayErrors = [];
  const ringPct = Math.round((state.overall_mastery ?? 0.71) * 100);
  const displayBriefing = briefing;
  const sessionsDone = data?.sessions_done || 4;
  const locale = fr ? 'fr-FR' : 'en-US';
  const studentName = user?.full_name?.split(' ')[0] || 'Étudiant';
  const kpis = state.kpis || {};
  const interleaved = state.interleaved_recommendation;
  const sourceLabel = state.source === 'computed'
    ? (fr ? 'Calculé' : 'Computed')
    : (fr ? 'Valeurs par défaut' : 'Default values');

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  return (
    <div data-screen-label="02 Hub" className="kp-hub-pad" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle,
      fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>

        {showMockBanner && !mockBannerDismissed && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
            borderRadius: 12, border: `1px solid ${k.border}`,
            background: isV2 ? k.surfaceAlt : '#f8fafc',
          }}>
            <Pill tone="slate" k={k} isV2={isV2}>{fr ? 'Exemple' : 'Sample'}</Pill>
            <span style={{ flex: 1, fontSize: 12, color: k.textMuted, fontStyle: 'italic' }}>
              {t.dashboardMockData}
            </span>
            <button
              type="button"
              onClick={() => setMockBannerDismissed(true)}
              aria-label={fr ? 'Masquer' : 'Dismiss'}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: k.textFaint, fontSize: 18, lineHeight: 1, padding: '0 4px', fontFamily: 'inherit',
              }}
            >
              ×
            </button>
          </div>
        )}

        {/* Block A */}
        <Card k={k} isV2={isV2} style={{ position: 'relative', overflow: 'hidden', borderRadius: 20 }}>
          {!isV2 && (
            <>
              <div style={{ position: 'absolute', top: -60, right: -60, width: 280, height: 280, background: 'radial-gradient(circle,rgba(37,99,235,0.07),transparent 65%)', pointerEvents: 'none' }} />
              <div style={{ position: 'absolute', bottom: -40, left: '40%', width: 200, height: 200, background: 'radial-gradient(circle,rgba(249,115,22,0.06),transparent 65%)', pointerEvents: 'none' }} />
            </>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 28, flexWrap: 'wrap', position: 'relative', zIndex: 1 }}>
            <ScoreRing pct={ringPct} size={120} k={k} isV2={isV2} />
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
                <CognitiveLoadMeter level={state.cognitive_load} k={k} isV2={isV2} fr={fr} />
                <ZPDStatus state={state.zpd_state} k={k} fr={fr} />
              </div>
              <div style={{
                display: 'inline-flex', alignItems: 'flex-start', gap: 10,
                background: isV2 ? k.surfaceAlt : '#f8faff',
                border: `1px solid ${isV2 ? k.border : '#dbeafe'}`,
                borderRadius: 12, padding: '10px 14px', marginBottom: 14, maxWidth: 680,
              }}>
                <Icons.Sparkle size={16} style={{ color: k.primary, flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontSize: 13, color: k.textMuted, lineHeight: 1.55 }}
                  dangerouslySetInnerHTML={{ __html: displayBriefing || (fr
                    ? 'Tu maîtrises bien le <strong>contrôle de gestion</strong> — priorité : <strong>seuil de rentabilité</strong> (10 min).'
                    : 'You\'re doing well in <strong>management accounting</strong> — priority: <strong>break-even point</strong> (10 min).') }}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <Button variant="dark" icon={Icons.Play} onClick={onStartChat} k={k} isV2={isV2}>
                  {fr ? 'Lancer ma session de révision' : 'Start revision session'}
                </Button>
                <div style={{
                  display: 'flex', gap: 6, alignItems: 'center', padding: '8px 12px',
                  background: isV2 ? k.surfaceAlt : '#f8fafc', borderRadius: 10,
                  border: `1px solid ${k.border}`, fontSize: 13, color: k.textMuted,
                }}>
                  <Icons.Bolt size={14} style={{ color: '#ea580c' }} />
                  <span>{fr ? 'Objectif : revoir 3 notions · 2 quiz' : 'Goal: 3 concepts · 2 quizzes'}</span>
                </div>
              </div>
            </div>
            <div className="kp-hub-kpis" style={{ display: 'flex', gap: 12, flexShrink: 0 }}>
              {[
                { v: String(kpis.quizzes_done ?? data?.message_count ?? 0), l: fr ? 'Quiz réalisés' : 'Quizzes done', ic: Icons.Check, c: '#2563eb', bg: '#eff6ff' },
                { v: String(kpis.mastered_concepts ?? 0), l: fr ? 'Notions maîtrisées' : 'Concepts mastered', ic: Icons.Check, c: '#059669', bg: '#ecfdf5' },
                { v: String(kpis.to_review ?? displayPriorities.filter((p) => p.priority === 'high').length), l: fr ? 'À revoir' : 'To review', ic: Icons.Bell, c: '#ea580c', bg: '#fff7ed' },
                { v: String(kpis.next_deadline_days ?? 2), l: fr ? 'Jours avant échéance' : 'Days to deadline', ic: Icons.Clock, c: '#9333ea', bg: '#faf5ff' },
              ].map((item) => (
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

        {/* Blocks B + G */}
        <div className="kp-hub-grid-2-1" style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 20 }}>
          <Card k={k} isV2={isV2}>
            <SectionHeader icon={Icons.Pulse} title={fr ? 'Mes cours' : 'My courses'}
              badge={`${displayCourses.length} ${fr ? 'cours actifs' : 'active'}`} k={k} isV2={isV2}
              right={<button type="button" style={{ fontSize: 12, color: k.primary, fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}>{fr ? 'Voir tout' : 'See all'}</button>}
            />
            {displayCourses.map((c, i) => {
              const mt = masteryTheme(c.pct);
              return (
                <div key={c.name} style={{
                  padding: '14px 0', borderTop: i ? `1px solid ${k.border}` : 'none',
                  display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 16, alignItems: 'center',
                }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <span style={{ fontSize: 14, fontWeight: 600 }}>{c.name}</span>
                      <span style={{ fontSize: 10, fontWeight: 600, color: mt.fg, background: mt.bg, padding: '2px 7px', borderRadius: 6, border: `1px solid ${mt.bd}` }}>{mt.label}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <ProgressBar pct={c.pct} />
                      <span style={{ fontSize: 14, fontWeight: 700, color: mt.fg, width: 36 }}>{c.pct}%</span>
                    </div>
                    <div style={{ marginTop: 5, fontSize: 11, color: k.textFaint }}>{c.quiz} {fr ? 'quiz réalisés' : 'quizzes'}</div>
                  </div>
                  {c.spark && <SparkLine data={c.spark} color={mt.fg} />}
                  <TrendIcon direction={c.trend} k={k} />
                </div>
              );
            })}
          </Card>

          <Card k={k} isV2={isV2} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <SectionHeader icon={Icons.Bolt} title={fr ? 'Objectifs semaine' : 'Weekly goals'} k={k} isV2={isV2} />
            {[
              { label: fr ? 'Quiz réalisés' : 'Quizzes done', done: sessionsDone, total: 6, color: '#2563eb' },
              { label: fr ? 'Notions maîtrisées' : 'Concepts mastered', done: 8, total: 12, color: '#059669' },
            ].map((g) => (
              <div key={g.label} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <MiniRing pct={Math.round(g.done / g.total * 100)} size={48} color={g.color} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>{g.label}</div>
                  <div style={{ fontSize: 12, color: k.textMuted }}>{g.done} / {g.total}</div>
                </div>
              </div>
            ))}
            <div style={{ padding: '12px 0', borderTop: `1px solid ${k.border}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 13, fontWeight: 600 }}>
                <span>{fr ? 'Temps de révision' : 'Study time'}</span>
                <span style={{ color: '#ea580c' }}>2h30 / 4h</span>
              </div>
              <ProgressBar pct={63} />
            </div>
            <div style={{
              padding: '12px 14px', background: isV2 ? k.surfaceAlt : '#ecfdf5',
              border: `1px solid ${isV2 ? k.border : '#a7f3d0'}`, borderRadius: 12,
              display: 'flex', alignItems: 'center', gap: 10,
            }}>
              <Icons.Pulse size={18} style={{ color: '#059669' }} />
              <span style={{ fontSize: 13, color: isV2 ? k.textMuted : '#065f46', fontWeight: 500, lineHeight: 1.4 }}>
                {fr ? '+12 % en Finance cette semaine. Continue comme ça.' : '+12% in Finance this week. Keep going.'}
              </span>
            </div>
          </Card>
        </div>

        {/* Blocks C + D + E */}
        <div className="kp-hub-grid-2-1" style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 20 }}>
          <Card k={k} isV2={isV2}>
            <SectionHeader icon={Icons.Check} title={fr ? 'Mes erreurs à revoir' : 'Errors to review'}
              badge={displayErrors.length ? `${displayErrors.length} ${fr ? 'récentes' : 'recent'}` : undefined}
              k={k} isV2={isV2} />
            {!displayErrors.length ? (
              <div style={{ fontSize: 13, color: k.textMuted, padding: '8px 0', lineHeight: 1.5 }}>
                {t.dashboardNoErrors}
              </div>
            ) : displayErrors.map((e) => {
              const open = expandedError === e.id;
              return (
                <div key={e.id} style={{
                  border: `1px solid ${open ? '#fed7aa' : k.border}`, borderRadius: 14,
                  overflow: 'hidden', marginBottom: 10,
                }}>
                  <button type="button" onClick={() => setExpandedError(open ? null : e.id)}
                    style={{
                      width: '100%', display: 'flex', alignItems: 'flex-start', gap: 12,
                      padding: '12px 14px', cursor: 'pointer', textAlign: 'left',
                      background: open ? (isV2 ? k.surfaceAlt : '#fff7ed') : (isV2 ? k.surface : '#fafafa'),
                      border: 'none', fontFamily: 'inherit',
                    }}>
                    <div style={{
                      width: 28, height: 28, borderRadius: 8, background: '#fef2f2',
                      border: '1px solid #fecaca', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                      color: '#dc2626', fontWeight: 700, fontSize: 12,
                    }}>✕</div>
                    <div style={{ flex: 1 }}>
                      <div className="kp-eyebrow" style={{ marginBottom: 3 }}>{e.course} · {e.concept}</div>
                      <div style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.45 }}>{e.question}</div>
                    </div>
                    <Icons.Chevron size={16} style={{ color: k.textFaint, transform: open ? 'rotate(-90deg)' : 'none', flexShrink: 0, marginTop: 6 }} />
                  </button>
                  {open && (
                    <div style={{ padding: '0 14px 14px', background: isV2 ? k.surface : '#fff' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, margin: '12px 0' }}>
                        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '10px 12px' }}>
                          <div className="kp-eyebrow" style={{ color: '#dc2626', marginBottom: 5 }}>{fr ? 'Ta réponse' : 'Your answer'}</div>
                          <div style={{ fontSize: 13, lineHeight: 1.5 }}>{e.given}</div>
                        </div>
                        <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 10, padding: '10px 12px' }}>
                          <div className="kp-eyebrow" style={{ color: '#059669', marginBottom: 5 }}>{fr ? 'Bonne réponse' : 'Correct'}</div>
                          <div style={{ fontSize: 13, lineHeight: 1.5 }}>{e.correct}</div>
                        </div>
                      </div>
                      <div style={{ background: isV2 ? k.surfaceAlt : '#f8faff', border: `1px solid ${k.border}`, borderRadius: 10, padding: '10px 12px', marginBottom: 12 }}>
                        <div className="kp-eyebrow" style={{ color: k.primary, marginBottom: 5 }}>{fr ? 'Pourquoi ?' : 'Why?'}</div>
                        <div style={{ fontSize: 13, lineHeight: 1.6, color: k.textMuted }}>{e.explanation}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <Button variant="primary" size="sm" icon={Icons.Book} onClick={onStartChat} k={k} isV2={isV2} style={{ flex: 1 }}>
                          {fr ? 'Revoir cette notion' : 'Review concept'}
                        </Button>
                        <Button variant="secondary" size="sm" icon={Icons.Check} onClick={onStartChat} k={k} isV2={isV2} style={{ flex: 1 }}>
                          {fr ? 'Me réévaluer' : 'Test me'}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </Card>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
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
              {displayPriorities.slice(0, 3).map((p, i) => {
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
                        {p.examIn <= 7 && (
                          <span style={{ fontSize: 10, color: '#9333ea', fontWeight: 600, background: '#faf5ff', padding: '2px 6px', borderRadius: 5 }}>
                            {fr ? `Quiz dans ${p.examIn}j` : `Quiz in ${p.examIn}d`}
                          </span>
                        )}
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

            <Card k={k} isV2={isV2}>
              <SectionHeader icon={Icons.Bell} title={fr ? 'Rappels' : 'Reminders'} k={k} isV2={isV2} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <NotifCard type="exam" k={k} isV2={isV2}
                  text={fr ? 'Quiz Contrôle de gestion dans 2 jours. 4 notions à consolider.' : 'Management quiz in 2 days. 4 concepts to review.'}
                  actionLabel={fr ? 'Réviser maintenant' : 'Review now'} onAction={onStartChat} />
                <NotifCard type="reminder" k={k} isV2={isV2}
                  text={fr ? 'Ce soir à 20h30 : session de 10 min sur tes 3 notions prioritaires.' : 'Tonight at 8:30 PM: 10-min session on your top 3 concepts.'}
                  actionLabel={fr ? 'Planifier' : 'Schedule'} onAction={() => {}} />
                <NotifCard type="progress" k={k} isV2={isV2}
                  text={fr ? 'Bravo, +12 % en Finance d\'entreprise cette semaine.' : 'Great job, +12% in Corporate Finance this week.'} />
              </div>
            </Card>
          </div>
        </div>

        {/* Row 4: Notions + History */}
        <div className="kp-hub-grid-1-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          <Card k={k} isV2={isV2}>
            <SectionHeader icon={Icons.Sheet} title={fr ? 'Notions prioritaires' : 'Priority concepts'}
              badge={`${displayPriorities.length} ${fr ? 'notions' : 'concepts'}`} k={k} isV2={isV2} />
            {displayPriorities.map((p, i) => {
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

          <Card k={k} isV2={isV2}>
            <SectionHeader icon={Icons.Chat} title={fr ? 'Historique des conversations' : 'Chat history'} k={k} isV2={isV2} />
            {CHAT_HISTORY.map((h, i) => (
              <div key={h.id} role="button" tabIndex={0} onClick={onStartChat} onKeyDown={(e) => e.key === 'Enter' && onStartChat()}
                style={{
                  display: 'flex', gap: 12, padding: '12px 0', cursor: 'pointer',
                  borderTop: i ? `1px solid ${k.border}` : 'none',
                }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 10, flexShrink: 0,
                  background: k.primarySoft, border: `1px solid ${k.border}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Icons.Book size={16} style={{ color: k.primary }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 2 }}>{h.topic}</div>
                  <div style={{ fontSize: 12, color: k.textMuted, fontStyle: 'italic', marginBottom: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>« {h.excerpt} »</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {h.tags.map((tag) => (
                      <span key={tag} style={{ fontSize: 10, fontWeight: 600, color: k.textMuted, background: k.surfaceAlt, padding: '2px 7px', borderRadius: 5 }}>{tag}</span>
                    ))}
                    <span style={{ fontSize: 10, color: k.textFaint, marginLeft: 'auto' }}>{h.date}</span>
                  </div>
                </div>
              </div>
            ))}
            <button type="button" onClick={onStartChat} style={{
              marginTop: 8, width: '100%', padding: 10, borderRadius: 10,
              border: `1px dashed ${k.border}`, background: 'transparent', color: k.primary,
              fontWeight: 600, fontSize: 13, fontFamily: 'inherit', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            }}>
              <Icons.Plus size={14} />{fr ? 'Nouvelle conversation' : 'New conversation'}
            </button>
          </Card>
        </div>

        <div style={{ height: 20 }} />
      </div>
    </div>
  );
}
