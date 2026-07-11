import { useEffect, useMemo, useState } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import { Card, SectionHeader } from '../primitives.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useLearningState } from './useLearningState.jsx';
import { fetchScheduledReviews } from '../chat-mvp/api.js';
import { seed } from '../../demo/seedData.js';

function buildMonthDays(year, month) {
  const first = new Date(year, month, 1);
  const startPad = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startPad; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);
  return cells;
}

function reviewsByDay(reviews, year, month) {
  const map = {};
  for (const r of reviews) {
    const d = new Date(r.scheduled_for);
    if (d.getFullYear() !== year || d.getMonth() !== month) continue;
    const day = d.getDate();
    if (!map[day]) map[day] = [];
    map[day].push(r);
  }
  return map;
}

const REVIEW_TYPE_META = {
  all: { fr: 'Toutes', en: 'All', color: '#64748B', bg: '#F8FAFC', bd: '#E2E8F0' },
  recall: { fr: 'Rappel libre', en: 'Free recall', color: '#2563EB', bg: '#EFF6FF', bd: '#BFDBFE' },
  flashcard: { fr: 'Flashcard', en: 'Flashcard', color: '#7C3AED', bg: '#F5F3FF', bd: '#DDD6FE' },
};

function chipStyle(reviewType) {
  const meta = REVIEW_TYPE_META[reviewType] || REVIEW_TYPE_META.recall;
  return { background: meta.bg, color: meta.color, border: `1px solid ${meta.bd}` };
}

function filterReviewsByType(reviews, typeFilter) {
  if (typeFilter === 'all') return reviews;
  return reviews.filter((r) => (r.review_type || 'recall') === typeFilter);
}

function NavButton({ onClick, children, k, isV2, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      style={{
        width: 28, height: 28, borderRadius: 7,
        background: isV2 ? k.surfaceAlt : '#F8FAFC',
        border: `1px solid ${k.border}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'pointer', fontFamily: 'inherit', color: k.textMuted,
      }}
    >
      {children}
    </button>
  );
}

export function StudentCalendarScreen() {
  const { version, lang, setScreen } = useKapsul();
  const { demoMode } = useDemoMode();
  const { user } = useAuth();
  const { reviews: ctxReviews, reload } = useLearningState();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';
  const cal = seed.calendar;
  const now = new Date();
  const todayY = now.getFullYear();
  const todayM = now.getMonth();
  const todayD = now.getDate();
  const todayIso = now.toISOString().slice(0, 10);

  const [viewYear, setViewYear] = useState(todayY);
  const [viewMonth, setViewMonth] = useState(todayM);
  const [selectedDay, setSelectedDay] = useState(todayD);
  const [typeFilter, setTypeFilter] = useState('all');
  const [liveReviews, setLiveReviews] = useState([]);

  useEffect(() => {
    if (demoMode || !user?.id) {
      setLiveReviews([]);
      return undefined;
    }
    let cancelled = false;
    fetchScheduledReviews()
      .then((data) => {
        if (!cancelled) setLiveReviews(data?.reviews || ctxReviews || []);
      })
      .catch(() => { if (!cancelled) setLiveReviews(ctxReviews || []); });
    return () => { cancelled = true; };
  }, [demoMode, user?.id, ctxReviews]);

  const cells = useMemo(() => buildMonthDays(viewYear, viewMonth), [viewYear, viewMonth]);
  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    fr ? 'fr-FR' : 'en-US',
    { month: 'long', year: 'numeric' },
  );
  const monthShort = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    fr ? 'fr-FR' : 'en-US',
    { month: 'short' },
  );

  const filteredReviews = useMemo(
    () => filterReviewsByType(liveReviews, typeFilter),
    [liveReviews, typeFilter],
  );

  const dayMap = reviewsByDay(filteredReviews, viewYear, viewMonth);
  const selectedReviews = dayMap[selectedDay] || [];

  const monthKeyPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const monthReviews = filteredReviews.filter((r) => r.scheduled_for?.startsWith(monthKeyPrefix));
  const monthUpcoming = monthReviews.filter((r) => r.scheduled_for >= todayIso).length;
  const totalUpcoming = filteredReviews.filter((r) => r.scheduled_for >= todayIso).length;

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
    setSelectedDay(1);
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
    setSelectedDay(1);
  };

  const goToday = () => {
    setViewYear(todayY);
    setViewMonth(todayM);
    setSelectedDay(todayD);
  };

  const weekDays = fr
    ? ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  if (demoMode) {
    return (
      <div data-screen-label="Calendrier · v3" className="kp-hub-pad" style={{
        flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
      }}>
        <div style={{ maxWidth: 960, margin: '0 auto' }}>
          <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>{fr ? 'Calendrier' : 'Calendar'}</h1>
          <p style={{ margin: '0 0 20px', fontSize: 14, color: k.textMuted }}>
            {fr ? 'Révisions espacées · données démo' : 'Spaced reviews · demo data'}
          </p>
          <Card k={k} isV2={isV2}>
            <SectionHeader icon={Icons.Calendar} title={monthLabel} k={k} isV2={isV2} />
            <p style={{ color: k.textMuted, fontSize: 13 }}>{cal.stats.upcoming} {fr ? 'rappels à venir' : 'upcoming reviews'}</p>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div data-screen-label="Calendrier · live" style={{
      flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden',
      background: isV2 ? k.bg : '#F8FAFC', fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{
        padding: '14px 20px 10px', borderBottom: `1px solid ${k.border}`,
        background: isV2 ? k.surface : '#fff', flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <NavButton onClick={prevMonth} k={k} isV2={isV2} title={fr ? 'Mois précédent' : 'Previous month'}>
              <Icons.Chevron size={13} style={{ transform: 'rotate(180deg)' }} />
            </NavButton>
            <h2 style={{
              margin: 0, fontSize: 17, fontWeight: 800, minWidth: 170, textAlign: 'center',
              letterSpacing: '-0.02em',
            }}>
              {monthLabel}
            </h2>
            <NavButton onClick={nextMonth} k={k} isV2={isV2} title={fr ? 'Mois suivant' : 'Next month'}>
              <Icons.Chevron size={13} />
            </NavButton>
            <button
              type="button"
              onClick={goToday}
              style={{
                padding: '5px 12px', borderRadius: 7,
                background: isV2 ? k.primarySoft : '#EFF6FF',
                color: k.primary, border: `1px solid ${isV2 ? k.border : '#BFDBFE'}`,
                fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              {fr ? "Aujourd'hui" : 'Today'}
            </button>
          </div>

          <div style={{ flex: 1 }} />

          {user?.id && (
            <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#2563EB' }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: '#2563EB' }}>{monthUpcoming}</span>
                <span style={{ fontSize: 11, color: k.textFaint }}>
                  {fr ? 'ce mois' : 'this month'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#059669' }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: '#059669' }}>{totalUpcoming}</span>
                <span style={{ fontSize: 11, color: k.textFaint }}>
                  {fr ? 'à venir' : 'upcoming'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: k.textFaint }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: k.text }}>{monthReviews.length}</span>
                <span style={{ fontSize: 11, color: k.textFaint }}>
                  {fr ? 'ce mois (total)' : 'this month (total)'}
                </span>
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
          {Object.entries(REVIEW_TYPE_META).map(([id, meta]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTypeFilter(id)}
              style={{
                padding: '4px 11px', borderRadius: 9999, fontSize: 11, fontWeight: 600,
                fontFamily: 'inherit', cursor: 'pointer',
                background: typeFilter === id ? meta.bg : (isV2 ? k.surfaceAlt : '#F8FAFC'),
                color: typeFilter === id ? meta.color : k.textFaint,
                border: `1.5px solid ${typeFilter === id ? meta.bd : k.border}`,
              }}
            >
              {fr ? meta.fr : meta.en}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{
            fontSize: 10, fontWeight: 700, color: k.textFaint,
            textTransform: 'uppercase', letterSpacing: '0.07em',
          }}>
            {fr ? 'Type' : 'Type'}
          </span>
          {['recall', 'flashcard'].map((id) => {
            const meta = REVIEW_TYPE_META[id];
            return (
              <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <div style={{ width: 8, height: 8, borderRadius: 2, background: meta.color }} />
                <span style={{ fontSize: 11, fontWeight: 600, color: meta.color }}>
                  {fr ? meta.fr : meta.en}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', minHeight: 0, overflow: 'hidden' }}>
        {!user?.id ? (
          <div style={{ flex: 1, padding: 32, color: k.textMuted }}>
            {fr ? 'Connectez-vous pour voir vos rappels.' : 'Sign in to see your reviews.'}
          </div>
        ) : (
          <>
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 4, marginBottom: 8 }}>
                {weekDays.map((d) => (
                  <div key={d} style={{
                    textAlign: 'center', fontSize: 10, fontWeight: 700,
                    color: k.textFaint, padding: 4,
                  }}
                  >
                    {d}
                  </div>
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 4 }}>
                {cells.map((day, i) => {
                  if (day == null) return <div key={`e-${i}`} />;
                  const chips = dayMap[day] || [];
                  const isToday = viewYear === todayY && viewMonth === todayM && day === todayD;
                  const isSelected = day === selectedDay;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      style={{
                        minHeight: 72, padding: 4, borderRadius: 8, textAlign: 'left', cursor: 'pointer',
                        border: `1px solid ${isSelected ? k.primary : isToday ? '#93C5FD' : k.border}`,
                        background: isSelected ? k.primarySoft : (isV2 ? k.surfaceAlt : '#fff'),
                        fontFamily: 'inherit',
                      }}
                    >
                      <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 4 }}>{day}</div>
                      {chips.slice(0, 2).map((r) => {
                        const cs = chipStyle(r.review_type || 'recall');
                        return (
                          <div
                            key={r.id || `${r.concept_id}-${r.scheduled_for}`}
                            style={{
                              fontSize: 8, padding: '2px 4px', borderRadius: 4, marginBottom: 2,
                              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                              ...cs,
                            }}
                            title={r.concept_name}
                          >
                            {(r.concept_name || r.review_type || 'Review').slice(0, 14)}
                          </div>
                        );
                      })}
                      {chips.length > 2 && (
                        <div style={{ fontSize: 9, color: k.textMuted }}>+{chips.length - 2}</div>
                      )}
                    </button>
                  );
                })}
              </div>

              {liveReviews.length === 0 && (
                <p style={{ marginTop: 16, color: k.textMuted, fontSize: 13, lineHeight: 1.5 }}>
                  {fr
                    ? 'Aucun rappel — répondez à un quiz dans le chat pour en créer un.'
                    : 'No reviews yet — answer a quiz in chat to schedule one.'}
                </p>
              )}
            </div>

            <div style={{
              width: 280, flexShrink: 0, borderLeft: `1px solid ${k.border}`,
              background: isV2 ? k.surface : '#fff',
              display: 'flex', flexDirection: 'column', overflow: 'hidden',
            }}>
              <div style={{
                padding: '14px 16px', borderBottom: `1px solid ${k.border}`, flexShrink: 0,
              }}>
                <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: k.textFaint, marginBottom: 4 }}>
                  {fr ? 'Jour sélectionné' : 'Selected day'}
                </div>
                <div style={{ fontSize: 16, fontWeight: 800 }}>
                  {selectedDay} {monthShort} {viewYear}
                </div>
              </div>

              <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px' }}>
                {selectedReviews.length === 0 ? (
                  <div style={{ fontSize: 13, color: k.textMuted, fontStyle: 'italic', lineHeight: 1.5 }}>
                    {fr
                      ? 'Aucun rappel ce jour-là.'
                      : 'No reviews on this day.'}
                  </div>
                ) : (
                  selectedReviews.map((r) => {
                    const typeMeta = REVIEW_TYPE_META[r.review_type] || REVIEW_TYPE_META.recall;
                    return (
                      <div
                        key={r.id || `${r.concept_id}-${r.scheduled_for}`}
                        style={{ padding: '10px 0', borderBottom: `1px solid ${k.border}` }}
                      >
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{r.concept_name || r.concept_id}</div>
                        <div style={{ fontSize: 11, color: typeMeta.color, marginTop: 4, fontWeight: 600 }}>
                          {fr ? typeMeta.fr : typeMeta.en} · {r.scheduled_for}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {selectedReviews.length > 0 && (
                <div style={{ padding: '12px 16px', borderTop: `1px solid ${k.border}`, flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => { reload(); setScreen('chat'); }}
                    style={{
                      width: '100%', padding: '10px', borderRadius: 8, border: 'none',
                      background: k.primary, color: '#fff', fontWeight: 600, cursor: 'pointer',
                      fontFamily: 'inherit', fontSize: 13,
                    }}
                  >
                    {fr ? 'Réviser maintenant →' : 'Review now →'}
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
