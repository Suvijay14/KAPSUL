import { useMemo } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import { Card, Pill, SectionHeader } from '../primitives.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useLearningState } from './useLearningState.jsx';

function buildMonthDays(year, month) {
  const first = new Date(year, month, 1);
  const startPad = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startPad; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(new Date(year, month, d));
  }
  return cells;
}

export function StudentCalendarScreen() {
  const { version, lang } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const fr = lang === 'fr';
  const { reviews, loading } = useLearningState();

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const cells = useMemo(() => buildMonthDays(year, month), [year, month]);
  const monthLabel = now.toLocaleDateString(fr ? 'fr-FR' : 'en-US', { month: 'long', year: 'numeric' });

  const byDate = useMemo(() => {
    const map = {};
    reviews.forEach((r) => {
      const d = String(r.scheduled_for).slice(0, 10);
      if (!map[d]) map[d] = [];
      map[d].push(r);
    });
    return map;
  }, [reviews]);

  const todayStr = now.toISOString().slice(0, 10);
  const monthReviews = reviews.filter((r) => String(r.scheduled_for).slice(0, 7) === todayStr.slice(0, 7));
  const completed = monthReviews.filter((r) => String(r.scheduled_for) < todayStr).length;
  const upcoming = monthReviews.filter((r) => String(r.scheduled_for) >= todayStr).length;

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  const weekDays = fr
    ? ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <div data-screen-label="Calendrier" className="kp-hub-pad" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>{fr ? 'Calendrier' : 'Calendar'}</h1>
        <p style={{ margin: '0 0 20px', fontSize: 14, color: k.textMuted }}>
          {fr ? 'Rappels programmés et révisions espacées' : 'Scheduled reviews and spaced repetition'}
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
          <Card k={k} isV2={isV2} style={{ textAlign: 'center', padding: 16 }}>
            <div style={{ fontSize: 22, fontWeight: 900, color: k.primary }}>{upcoming}</div>
            <div style={{ fontSize: 12, color: k.textMuted }}>{fr ? 'À venir ce mois' : 'Upcoming this month'}</div>
          </Card>
          <Card k={k} isV2={isV2} style={{ textAlign: 'center', padding: 16 }}>
            <div style={{ fontSize: 22, fontWeight: 900, color: '#059669' }}>{completed}</div>
            <div style={{ fontSize: 12, color: k.textMuted }}>{fr ? 'Passés ce mois' : 'Past this month'}</div>
          </Card>
        </div>

        <Card k={k} isV2={isV2}>
          <SectionHeader icon={Icons.Calendar} title={monthLabel} k={k} isV2={isV2} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 8 }}>
            {weekDays.map((d) => (
              <div key={d} style={{ textAlign: 'center', fontSize: 10, fontWeight: 700, color: k.textFaint, padding: 4 }}>
                {d}
              </div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
            {cells.map((date, i) => {
              if (!date) return <div key={`e-${i}`} />;
              const key = date.toISOString().slice(0, 10);
              const items = byDate[key] || [];
              const isToday = key === todayStr;
              return (
                <div key={key} style={{
                  minHeight: 52, padding: 6, borderRadius: 8,
                  border: `1px solid ${isToday ? k.primary : k.border}`,
                  background: isToday ? k.primarySoft : (isV2 ? k.surfaceAlt : '#fff'),
                }}>
                  <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 4 }}>{date.getDate()}</div>
                  {items.slice(0, 2).map((r) => (
                    <div key={r.id} style={{
                      fontSize: 9, padding: '2px 4px', borderRadius: 4, marginBottom: 2,
                      background: r.review_type === 'flashcard' ? '#EDE9FE' : '#FFF7ED',
                      color: r.review_type === 'flashcard' ? '#6D28D9' : '#EA580C',
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }} title={r.concept_name}>
                      {r.concept_name?.slice(0, 12) || '·'}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </Card>

        {!loading && !reviews.length && (
          <p style={{ marginTop: 16, fontSize: 13, color: k.textMuted, textAlign: 'center' }}>
            {fr ? 'Aucun rappel — une erreur en quiz en créera un.' : 'No reviews yet — a quiz mistake will schedule one.'}
          </p>
        )}
      </div>
    </div>
  );
}
