import { useTranslation } from 'react-i18next';
import { KapsulIcons as Icons } from '../icons.jsx';
import { ProgressBar, Pill, masteryTheme } from '../primitives.jsx';
import { formatNextReviewInfo } from '../i18n/relativeDates.js';
import { deriveCardMasteryDisplay } from './masteryDisplayPolicy.js';
import { MasteryPctDisplay } from './MasteryPctDisplay.jsx';

/**
 * Prototype-shaped course card for the Hub 2-column grid.
 * Uses merged library + learning-state fields only — no per-card API calls.
 */
export function HubSubjectCard({ subject, k, isV2, fr, onStartChat, t: tCommon }) {
  const { t } = useTranslation('hub');
  const display = subject.masteryDisplay ?? deriveCardMasteryDisplay(subject);
  const pct = display.masteryPct;
  const mt = pct != null ? masteryTheme(pct) : null;
  const recallPct = subject.recallRate != null
    ? Math.round(subject.recallRate * (subject.recallRate <= 1 ? 100 : 1))
    : null;
  const gaps = subject.gaps;
  const surface = isV2 ? k.surfaceAlt : '#fafafa';
  const reviewInfo = subject.nextReview
    ? formatNextReviewInfo(subject.nextReview, fr ? 'fr' : 'en')
    : null;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onStartChat}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onStartChat?.(); }}
      style={{
        background: surface,
        border: `1px solid ${mt?.bd || k.border}`,
        borderRadius: 14,
        padding: '14px 16px',
        cursor: onStartChat ? 'pointer' : 'default',
        transition: 'box-shadow 200ms, background 200ms',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 10 }}>
        {mt && (
          <div style={{
            width: 9, height: 9, borderRadius: '50%', background: mt.fg,
            marginTop: 5, flexShrink: 0,
          }} />
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontSize: 13, fontWeight: 700, color: k.text,
            marginBottom: 3, lineHeight: 1.3,
          }}>
            {subject.name}
          </div>
          {display.phase === 'displayable' && mt && (
            <Pill tone={mt.tone} k={k} isV2={isV2}>{mt.label}</Pill>
          )}
          {display.phase !== 'displayable' && tCommon && (
            <MasteryPctDisplay display={display} t={tCommon} k={k} size="hub" />
          )}
        </div>
        {display.phase === 'displayable' && tCommon && (
          <MasteryPctDisplay display={display} t={tCommon} k={k} size="hub" />
        )}
      </div>

      {display.phase === 'displayable' && pct != null && (
        <div style={{ marginBottom: 10 }}>
          <ProgressBar pct={pct} />
        </div>
      )}

      <div style={{
        display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 8,
      }}>
        <div style={{
          padding: '7px 9px', background: isV2 ? k.surface : '#fff',
          borderRadius: 8, border: `1px solid ${k.border}`,
        }}>
          <div style={{ fontSize: 9, fontWeight: 600, color: k.textFaint, marginBottom: 1 }}>
            {t('freeRecall')}
          </div>
          <div style={{
            fontSize: 14, fontWeight: 800,
            color: recallPct == null ? k.textFaint
              : recallPct >= 70 ? '#059669' : recallPct >= 50 ? '#ea580c' : '#dc2626',
          }}>
            {recallPct != null ? `${recallPct}%` : '—'}
          </div>
        </div>
        <div style={{
          padding: '7px 9px', background: isV2 ? k.surface : '#fff',
          borderRadius: 8, border: `1px solid ${k.border}`,
        }}>
          <div style={{ fontSize: 9, fontWeight: 600, color: k.textFaint, marginBottom: 1 }}>
            {t('gaps')}
          </div>
          <div style={{
            fontSize: 14, fontWeight: 800,
            color: gaps == null ? k.textFaint : gaps > 0 ? '#ea580c' : '#059669',
          }}>
            {gaps != null ? `${gaps}` : '—'}
          </div>
        </div>
      </div>

      {reviewInfo && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 5,
          fontSize: 10, color: k.textMuted,
        }}>
          <Icons.Clock size={10} style={{ color: k.textFaint }} />
          {t('nextReviewPrefix')}
          <strong style={{
            color: reviewInfo.isToday ? '#dc2626' : k.text,
          }}>
            {reviewInfo.label}
          </strong>
        </div>
      )}

      {subject.docCount != null && (
        <div style={{ marginTop: 6, fontSize: 10, color: k.textFaint }}>
          {t('documentsCount', { count: subject.docCount })}
        </div>
      )}
    </div>
  );
}
