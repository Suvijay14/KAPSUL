import { useEffect, useMemo, useState } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import { Card, SectionHeader } from '../primitives.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useLearningState } from './useLearningState.jsx';
import { fetchScheduledReviews } from '../chat-mvp/api.js';
import { seed, SUBJECT_CHIP_COLORS } from '../../demo/seedData.js';

function buildMonthDays(year, month) {
  const first = new Date(year, month, 1);
  const startPad = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startPad; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);
  return cells;
}

function chipColor(s) {
  return SUBJECT_CHIP_COLORS[s] || '#64748B';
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
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.getDate();
  const cells = useMemo(() => buildMonthDays(year, month), [year, month]);
  const monthLabel = now.toLocaleDateString(fr ? 'fr-FR' : 'en-US', { month: 'long', year: 'numeric' });
  const [selectedDay, setSelectedDay] = useState(today);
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

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  const weekDays = fr
    ? ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  if (demoMode) {
    const dayChips = cal.days[selectedDay] || [];
    const showDetail = dayChips.length > 0;
    return (
      <div data-screen-label="Calendrier · v3" className="kp-hub-pad" style={{
        flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
      }}>
        <div style={{ maxWidth: 960, margin: '0 auto' }}>
          <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>{fr ? 'Calendrier' : 'Calendar'}</h1>
          <p style={{ margin: '0 0 20px', fontSize: 14, color: k.textMuted }}>
            {fr ? 'Révisions espacées · données démo' : 'Spaced reviews · demo data'}
          </p>
          {/* demo calendar unchanged — abbreviated */}
          <Card k={k} isV2={isV2}>
            <SectionHeader icon={Icons.Calendar} title={monthLabel} k={k} isV2={isV2} />
            <p style={{ color: k.textMuted, fontSize: 13 }}>{cal.stats.upcoming} {fr ? 'rappels à venir' : 'upcoming reviews'}</p>
          </Card>
        </div>
      </div>
    );
  }

  const dayMap = reviewsByDay(liveReviews, year, month);
  const selectedReviews = dayMap[selectedDay] || [];
  const upcoming = liveReviews.filter((r) => r.scheduled_for >= now.toISOString().slice(0, 10)).length;

  return (
    <div data-screen-label="Calendrier · live" className="kp-hub-pad" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>{fr ? 'Calendrier' : 'Calendar'}</h1>
        <p style={{ margin: '0 0 20px', fontSize: 14, color: k.textMuted }}>
          {fr ? 'Rappels programmés après vos sessions' : 'Reviews scheduled from your sessions'}
        </p>

        {!user?.id && (
          <p style={{ color: k.textMuted }}>{fr ? 'Connectez-vous pour voir vos rappels.' : 'Sign in to see your reviews.'}</p>
        )}

        {user?.id && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 12, marginBottom: 20 }}>
              <Card k={k} isV2={isV2} style={{ textAlign: 'center', padding: 16 }}>
                <div style={{ fontSize: 24, fontWeight: 900, color: k.primary }}>{upcoming}</div>
                <div style={{ fontSize: 12, color: k.textMuted }}>{fr ? 'À venir' : 'Upcoming'}</div>
              </Card>
              <Card k={k} isV2={isV2} style={{ textAlign: 'center', padding: 16 }}>
                <div style={{ fontSize: 24, fontWeight: 900, color: '#059669' }}>{liveReviews.length}</div>
                <div style={{ fontSize: 12, color: k.textMuted }}>{fr ? 'Total programmés' : 'Total scheduled'}</div>
              </Card>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: selectedReviews.length ? '1fr 280px' : '1fr', gap: 20 }}>
              <Card k={k} isV2={isV2}>
                <SectionHeader icon={Icons.Calendar} title={monthLabel} k={k} isV2={isV2} />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 4, marginBottom: 8 }}>
                  {weekDays.map((d) => (
                    <div key={d} style={{ textAlign: 'center', fontSize: 10, fontWeight: 700, color: k.textFaint, padding: 4 }}>{d}</div>
                  ))}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 4 }}>
                  {cells.map((day, i) => {
                    if (day == null) return <div key={`e-${i}`} />;
                    const chips = dayMap[day] || [];
                    const isToday = day === today;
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
                        {chips.slice(0, 2).map((r) => (
                          <div key={r.id} style={{
                            fontSize: 8, padding: '2px 4px', borderRadius: 4, marginBottom: 2,
                            background: '#EFF6FF', color: '#2563EB',
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                          }} title={r.concept_name}>
                            {(r.concept_name || r.review_type || 'Review').slice(0, 14)}
                          </div>
                        ))}
                        {chips.length > 2 && (
                          <div style={{ fontSize: 9, color: k.textMuted }}>+{chips.length - 2}</div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </Card>

              {selectedReviews.length > 0 && (
                <Card k={k} isV2={isV2}>
                  <SectionHeader icon={Icons.Clock} title={`${selectedDay} ${monthLabel.split(' ')[0]}`} k={k} isV2={isV2} />
                  {selectedReviews.map((r) => (
                    <div key={r.id} style={{ padding: '10px 0', borderTop: `1px solid ${k.border}` }}>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{r.concept_name || r.concept_id}</div>
                      <div style={{ fontSize: 11, color: k.textMuted, marginTop: 4 }}>
                        {r.review_type || 'recall'} · {r.scheduled_for}
                      </div>
                    </div>
                  ))}
                  <button type="button" onClick={() => { reload(); setScreen('chat'); }} style={{
                    marginTop: 16, width: '100%', padding: '10px', borderRadius: 8, border: 'none',
                    background: k.primary, color: '#fff', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                  }}>
                    {fr ? 'Réviser maintenant →' : 'Review now →'}
                  </button>
                </Card>
              )}
            </div>

            {liveReviews.length === 0 && (
              <p style={{ marginTop: 16, color: k.textMuted, fontSize: 13 }}>
                {fr
                  ? 'Aucun rappel — répondez à un quiz dans le chat pour en créer un.'
                  : 'No reviews yet — answer a quiz in chat to schedule one.'}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
