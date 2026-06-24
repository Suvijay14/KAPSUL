import { useMemo, useState } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import { Card, Button, Pill, SectionHeader } from '../primitives.jsx';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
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

export function StudentCalendarScreen() {
  const { version, lang, setScreen } = useKapsul();
  const { demoMode } = useDemoMode();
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
  const [typeFilter, setTypeFilter] = useState(null);
  const [subjectFilter, setSubjectFilter] = useState(null);

  const bgStyle = isV2 ? { background: k.bg } : {
    background: 'radial-gradient(#e5e7eb 1px, transparent 1px) 0 0/20px 20px, #fafafa',
  };

  const weekDays = fr
    ? ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  if (!demoMode) {
    return (
      <div className="kp-hub-pad" style={{ flex: 1, padding: 32, ...bgStyle, fontFamily: k.fontUI }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>{fr ? 'Calendrier' : 'Calendar'}</h1>
        <p style={{ color: k.textMuted }}>{fr ? 'Aucun rappel programmé.' : 'No scheduled reviews.'}</p>
      </div>
    );
  }

  const dayChips = cal.days[selectedDay] || [];
  const showDetail = dayChips.length > 0;

  return (
    <div data-screen-label="Calendrier · v3" className="kp-hub-pad" style={{
      flex: 1, overflowY: 'auto', padding: '28px 36px', ...bgStyle, fontFamily: k.fontUI, color: k.text,
    }}>
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>{fr ? 'Calendrier' : 'Calendar'}</h1>
        <p style={{ margin: '0 0 20px', fontSize: 14, color: k.textMuted }}>
          {fr ? 'Révisions espacées et micro-révisions du soir' : 'Spaced reviews and evening micro-revisions'}
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 20 }}>
          {[
            { v: cal.stats.completed, l: fr ? 'Complétées' : 'Completed', c: '#059669' },
            { v: cal.stats.upcoming, l: fr ? 'À venir' : 'Upcoming', c: k.primary },
            { v: `${cal.stats.avgScore}%`, l: fr ? 'Score moyen' : 'Avg score', c: '#9333EA' },
          ].map((x) => (
            <Card key={x.l} k={k} isV2={isV2} style={{ textAlign: 'center', padding: 16 }}>
              <div style={{ fontSize: 24, fontWeight: 900, color: x.c }}>{x.v}</div>
              <div style={{ fontSize: 12, color: k.textMuted, marginTop: 4 }}>{x.l}</div>
            </Card>
          ))}
        </div>

        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: k.textFaint, marginBottom: 8 }}>TYPE</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {cal.typeFilters.map((t) => (
              <button key={t} type="button" onClick={() => setTypeFilter(typeFilter === t ? null : t)} style={{
                padding: '6px 12px', borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                border: `1px solid ${typeFilter === t ? k.primary : k.border}`,
                background: typeFilter === t ? k.primarySoft : (isV2 ? k.surfaceAlt : '#fff'),
                color: typeFilter === t ? k.primary : k.textMuted, fontFamily: 'inherit',
              }}>{t}</button>
            ))}
          </div>
        </div>
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: k.textFaint, marginBottom: 8 }}>{fr ? 'MATIÈRE' : 'SUBJECT'}</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {cal.subjectFilters.map((s) => (
              <button key={s} type="button" onClick={() => setSubjectFilter(subjectFilter === s ? null : s)} style={{
                padding: '6px 12px', borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                border: `1px solid ${subjectFilter === s ? chipColor(s) : k.border}`,
                background: subjectFilter === s ? `${chipColor(s)}18` : (isV2 ? k.surfaceAlt : '#fff'),
                color: subjectFilter === s ? chipColor(s) : k.textMuted, fontFamily: 'inherit',
              }}>{s}</button>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: showDetail ? '1fr 280px' : '1fr', gap: 20 }}>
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
                const chips = cal.days[day] || [];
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
                    {chips.slice(0, 2).map((chip, j) => (
                      chip.more ? (
                        <div key={j} style={{ fontSize: 9, color: k.textMuted, fontWeight: 600 }}>+{chip.more} de plus</div>
                      ) : (
                        <div key={j} style={{
                          fontSize: 8, padding: '2px 4px', borderRadius: 4, marginBottom: 2,
                          background: `${chipColor(chip.s)}20`, color: chipColor(chip.s),
                          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }} title={chip.t}>{chip.t.slice(0, 14)}</div>
                      )
                    ))}
                  </button>
                );
              })}
            </div>
          </Card>

          {showDetail && (
            <Card k={k} isV2={isV2}>
              <SectionHeader icon={Icons.Clock} title={`${selectedDay} ${monthLabel.split(' ')[0]}`} k={k} isV2={isV2} />
              <p style={{ margin: '0 0 12px', fontSize: 13, color: k.textMuted }}>{cal.dayDetail.summary}</p>
              {cal.dayDetail.items.map((item) => (
                <div key={item.titre} style={{
                  padding: '10px 0', borderTop: `1px solid ${k.border}`,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {item.urgent && <Pill tone="red" k={k} isV2={isV2}>Urgent</Pill>}
                    <span style={{ fontWeight: 600, fontSize: 13 }}>{item.titre}</span>
                  </div>
                  <div style={{ fontSize: 11, color: k.textMuted, marginTop: 4 }}>
                    {item.matiere} · {item.min} min
                  </div>
                </div>
              ))}
              <Button variant="primary" k={k} isV2={isV2} style={{ marginTop: 16, width: '100%' }}
                onClick={() => setScreen('chat')}
              >
                {cal.dayDetail.cta}
              </Button>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
