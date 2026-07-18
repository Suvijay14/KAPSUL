import { useEffect, useMemo, useRef } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';
import { formatReviewDayLabel } from './formatNextReview.js';

function groupReviewsByDay(reviews) {
  const groups = new Map();
  for (const r of reviews || []) {
    const key = String(r.scheduled_for || '').slice(0, 10);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, items]) => ({ dateKey, items }));
}

/**
 * Slide-in panel for upcoming scheduled reviews (prototype CalendarPopover shape).
 * Data: useLearningState().reviews / GET /api/v1/scheduled-reviews only.
 */
export function ScheduledReviewsPopover({
  open,
  onClose,
  reviews,
  fr,
  k,
  isV2,
  onStartChat,
  onOpenCalendar,
}) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) onClose?.();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open, onClose]);

  const groups = useMemo(() => groupReviewsByDay(reviews), [reviews]);
  const total = (reviews || []).length;

  if (!open) return null;

  return (
    <>
      <div
        role="presentation"
        style={{ position: 'fixed', inset: 0, zIndex: 49 }}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        data-testid="scheduled-reviews-popover"
        style={{
          position: 'fixed', top: 52, right: 16, zIndex: 50,
          width: 380, maxHeight: 'calc(100vh - 72px)',
          background: isV2 ? k.surface : '#fff',
          borderRadius: 16,
          border: `1px solid ${k.border}`,
          boxShadow: '0 8px 40px rgba(15,23,42,.14), 0 0 0 1px rgba(15,23,42,.06)',
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
          animation: 'calIn 180ms cubic-bezier(.4,0,.2,1)',
        }}
      >
        <div style={{
          padding: '14px 16px 10px', borderBottom: `1px solid ${k.border}`,
          display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0,
        }}>
          <Icons.Calendar size={16} style={{ color: k.primary }} />
          <span style={{ fontWeight: 700, fontSize: 14, color: k.text, flex: 1 }}>
            {fr ? 'Rappels programmés' : 'Scheduled reviews'}
          </span>
          <span style={{ fontSize: 11, color: k.textMuted }}>
            {total} {fr ? 'au total' : 'total'}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={fr ? 'Fermer' : 'Close'}
            style={{
              width: 26, height: 26, borderRadius: 7,
              background: isV2 ? k.surfaceAlt : '#F8FAFC',
              border: `1px solid ${k.border}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            ×
          </button>
        </div>

        <div style={{ overflowY: 'auto', flex: 1 }}>
          {total === 0 ? (
            <div style={{
              padding: '32px 16px', textAlign: 'center',
              color: k.textMuted, fontSize: 13, lineHeight: 1.5,
            }}>
              {fr
                ? 'Aucun rappel programmé. Répondez à un quiz dans le chat pour en créer un.'
                : 'No reviews scheduled yet. Complete a quiz in chat to schedule one.'}
            </div>
          ) : groups.map(({ dateKey, items }) => (
            <div key={dateKey}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '10px 12px 4px', position: 'sticky', top: 0,
                background: isV2 ? k.surface : '#fff', zIndex: 1,
              }}>
                <span style={{
                  fontSize: 12, fontWeight: 800,
                  color: formatReviewDayLabel(dateKey, fr) === (fr ? "Aujourd'hui" : 'Today')
                    ? k.primary : k.text,
                }}>
                  {formatReviewDayLabel(dateKey, fr)}
                </span>
                <span style={{ fontSize: 10, color: k.textFaint }}>{dateKey}</span>
                <span style={{
                  fontSize: 10, fontWeight: 700,
                  background: isV2 ? k.surfaceAlt : '#F1F5F9',
                  color: k.textMuted,
                  padding: '1px 6px', borderRadius: 9999, marginLeft: 'auto',
                }}>
                  {items.length}
                </span>
              </div>
              <div style={{ padding: '0 12px 6px' }}>
                {items.map((r) => (
                  <div
                    key={r.id || `${r.concept_id}-${r.scheduled_for}`}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 9,
                      padding: '8px 0', borderBottom: `1px solid ${k.border}`,
                    }}
                  >
                    <div style={{
                      width: 28, height: 28, borderRadius: 8,
                      background: isV2 ? k.surfaceAlt : '#EFF6FF',
                      border: `1px solid ${k.border}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0,
                    }}>
                      <Icons.Clock size={12} style={{ color: k.primary }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontSize: 12, fontWeight: 600, color: k.text,
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      }}>
                        {r.concept_name || r.concept_id}
                      </div>
                      <div style={{ fontSize: 10, color: k.textMuted, marginTop: 2 }}>
                        {r.review_type === 'flashcard'
                          ? (fr ? 'Flashcard' : 'Flashcard')
                          : (fr ? 'Rappel' : 'Recall')}
                      </div>
                    </div>
                    {onStartChat && (
                      <button
                        type="button"
                        onClick={onStartChat}
                        style={{
                          width: 26, height: 26, borderRadius: 7,
                          background: isV2 ? k.surfaceAlt : '#fff',
                          border: `1px solid ${k.border}`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          cursor: 'pointer', flexShrink: 0,
                        }}
                      >
                        <Icons.Arrow size={12} style={{ color: k.textMuted }} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div style={{ height: 12 }} />
        </div>

        {onOpenCalendar && total > 0 && (
          <div style={{ padding: '10px 12px', borderTop: `1px solid ${k.border}`, flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => { onOpenCalendar(); onClose?.(); }}
              style={{
                width: '100%', padding: '9px', borderRadius: 10,
                border: `1px dashed ${k.border}`, background: 'transparent',
                color: k.primary, fontWeight: 600, fontSize: 12,
                fontFamily: 'inherit', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              }}
            >
              <Icons.Calendar size={12} />
              {fr ? 'Voir le calendrier complet' : 'Open full calendar'}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
