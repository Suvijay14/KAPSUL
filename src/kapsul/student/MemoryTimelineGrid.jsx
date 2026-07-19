import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KapsulIcons as Icons } from '../icons.jsx';
import { formatWeekdayShort } from '../i18n/formatters.js';
import { useKapsul } from '../shell.jsx';

function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

function buildSevenDays(lang, td, formatShort) {
  const days = [];
  for (let offset = -1; offset <= 5; offset += 1) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + offset);
    let label;
    if (offset === -1) label = td('dates:yesterday');
    else if (offset === 0) label = td('dates:todayShort');
    else if (offset === 1) label = td('dates:tomorrow');
    else label = formatWeekdayShort(d, lang);
    days.push({
      date: d,
      iso: isoDate(d),
      label,
      dateLabel: formatShort(d, lang, { day: '2-digit', month: '2-digit' }),
      isToday: offset === 0,
    });
  }
  return days;
}

function groupReviewsByDate(reviews) {
  const map = {};
  for (const r of reviews || []) {
    const key = (r.scheduled_for || '').slice(0, 10);
    if (!key) continue;
    if (!map[key]) map[key] = [];
    map[key].push(r);
  }
  return map;
}

/**
 * Seven-day grid fed by scheduled-reviews only. Cells stay empty when no reviews fall on that day.
 */
export function MemoryTimelineGrid({
  reviews = [],
  k,
  isV2,
  fr,
  onOpenCalendar,
  onStartChat,
}) {
  const { lang } = useKapsul();
  const { t } = useTranslation('hub');
  const { t: td } = useTranslation('dates');
  const locale = lang === 'fr' ? 'fr' : 'en';
  const [selected, setSelected] = useState(null);

  const formatShort = (d, lng, opts) => {
    void lng;
    return new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-US', opts).format(d);
  };

  const REVIEW_TYPE_META = useMemo(() => ({
    recall: { color: '#059669', bg: '#ecfdf5', bd: '#a7f3d0', label: t('reviewTypeRecall') },
    flashcard: { color: '#7C3AED', bg: '#f5f3ff', bd: '#ddd6fe', label: t('reviewTypeFlashcard') },
  }), [t]);

  const days = useMemo(
    () => buildSevenDays(locale, td, formatShort),
    [locale, td, t],
  );
  const byDate = useMemo(() => groupReviewsByDate(reviews), [reviews]);
  const weekCount = useMemo(
    () => days.reduce((n, d) => n + (byDate[d.iso]?.length || 0), 0),
    [days, byDate],
  );

  return (
    <div>
      {!weekCount && (
        <div style={{ fontSize: 12, color: k.textMuted, marginBottom: 10, lineHeight: 1.45 }}>
          <div style={{ marginBottom: onOpenCalendar ? 8 : 0 }}>{t('timelineEmptyWeek')}</div>
          {onOpenCalendar && (
            <button
              type="button"
              onClick={onOpenCalendar}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 5,
                fontSize: 12, fontWeight: 600, color: k.primary,
                background: isV2 ? k.primarySoft : '#EFF6FF',
                border: `1px solid ${isV2 ? k.border : '#BFDBFE'}`,
                padding: '5px 10px', borderRadius: 7, cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              <Icons.Calendar size={11} />
              {t('timelineScheduleCta')}
            </button>
          )}
        </div>
      )}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap',
      }}
      >
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          {Object.entries(REVIEW_TYPE_META).map(([id, meta]) => (
            <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 600, color: meta.color }}>
              <div style={{ width: 7, height: 7, borderRadius: 2, background: meta.color }} />
              {meta.label}
            </div>
          ))}
        </div>
        {onOpenCalendar && (
          <button
            type="button"
            onClick={onOpenCalendar}
            style={{
              marginLeft: 'auto',
              display: 'inline-flex', alignItems: 'center', gap: 5,
              fontSize: 12, fontWeight: 600, color: k.primary,
              background: isV2 ? k.primarySoft : '#EFF6FF',
              border: `1px solid ${isV2 ? k.border : '#BFDBFE'}`,
              padding: '4px 10px', borderRadius: 7, cursor: 'pointer', fontFamily: 'inherit',
            }}
          >
            <Icons.Calendar size={11} />
            {t('openCalendar')}
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 5 }}>
        {days.map((day, di) => {
          const events = byDate[day.iso] || [];
          return (
            <div
              key={day.iso}
              style={{
                borderRadius: 12,
                background: day.isToday
                  ? (isV2 ? k.primarySoft : '#f8faff')
                  : (isV2 ? k.surfaceAlt : '#fafafa'),
                border: `1px solid ${day.isToday ? (isV2 ? k.border : '#dbeafe') : k.border}`,
                padding: '10px 8px',
                position: 'relative',
                minHeight: 88,
              }}
            >
              {day.isToday && (
                <div style={{
                  position: 'absolute', top: -1, left: '50%', transform: 'translateX(-50%)',
                  background: k.primary, color: '#fff', fontSize: 7, fontWeight: 800,
                  padding: '1px 6px', borderRadius: '0 0 5px 5px', letterSpacing: '0.06em',
                  whiteSpace: 'nowrap',
                }}
                >
                  {t('todayBadge')}
                </div>
              )}
              <div style={{ textAlign: 'center', marginBottom: 8, paddingTop: day.isToday ? 8 : 0 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: day.isToday ? k.primary : k.text }}>
                  {day.label}
                </div>
                <div style={{ fontSize: 9, color: k.textFaint }}>{day.dateLabel}</div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minHeight: 44 }}>
                {events.length === 0 && (
                  <div style={{ textAlign: 'center', color: k.border, fontSize: 20, paddingTop: 6 }}>·</div>
                )}
                {events.map((ev, ei) => {
                  const typeKey = ev.review_type === 'flashcard' ? 'flashcard' : 'recall';
                  const meta = REVIEW_TYPE_META[typeKey];
                  const isSel = selected?.di === di && selected?.ei === ei;
                  const isUrgent = day.isToday;
                  return (
                    <button
                      key={ev.id || `${ev.concept_id}-${ei}`}
                      type="button"
                      onClick={() => setSelected(isSel ? null : { di, ei, ev, meta, day })}
                      style={{
                        padding: '4px 6px', borderRadius: 6, cursor: 'pointer',
                        background: isUrgent ? meta.color : meta.bg,
                        border: `1px solid ${isSel ? meta.color : `${meta.color}30`}`,
                        fontSize: 9, fontWeight: 700, lineHeight: 1.3,
                        color: isUrgent ? '#fff' : meta.color,
                        fontFamily: 'inherit', textAlign: 'left',
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      }}
                      title={ev.concept_name || ev.concept_id}
                    >
                      {(ev.concept_name || ev.concept_id || typeKey).slice(0, 22)}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {selected && (
        <div style={{
          marginTop: 12, padding: '11px 14px', borderRadius: 10,
          background: selected.meta.bg, border: `1px solid ${selected.meta.bd}`,
          display: 'flex', alignItems: 'center', gap: 10,
        }}
        >
          <Icons.Clock size={15} style={{ color: selected.meta.color, flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: k.text }}>
              {selected.ev.concept_name || selected.ev.concept_id}
            </div>
            <div style={{ fontSize: 11, color: k.textMuted }}>
              {selected.meta.label}
              {' · '}
              {selected.day.label} {selected.day.dateLabel}
            </div>
          </div>
          {onStartChat && (
            <button
              type="button"
              onClick={onStartChat}
              style={{
                fontSize: 12, fontWeight: 600, color: selected.meta.color,
                background: isV2 ? k.surface : '#fff',
                border: `1px solid ${selected.meta.bd}`,
                padding: '5px 10px', borderRadius: 7, cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              {t('reviewArrow')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
