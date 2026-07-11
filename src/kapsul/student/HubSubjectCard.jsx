import { KapsulIcons as Icons } from '../icons.jsx';
import { ProgressBar, Pill, masteryTheme } from '../primitives.jsx';
import { formatNextReview } from './formatNextReview.js';

/**
 * Prototype-shaped course card for the Hub 2-column grid.
 * Uses merged library + learning-state fields only — no per-card API calls.
 */
export function HubSubjectCard({ subject, k, isV2, fr, onStartChat }) {
  const pct = subject.masteryPct;
  const mt = pct != null ? masteryTheme(pct) : null;
  const recallPct = subject.recallRate != null
    ? Math.round(subject.recallRate * (subject.recallRate <= 1 ? 100 : 1))
    : null;
  const gaps = subject.gaps;
  const surface = isV2 ? k.surfaceAlt : '#fafafa';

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
          {mt && (
            <Pill tone={mt.tone} k={k} isV2={isV2}>{mt.label}</Pill>
          )}
          {!mt && (
            <span style={{ fontSize: 10, color: k.textFaint, fontStyle: 'italic' }}>
              {fr ? 'Pas encore de données' : 'No data yet'}
            </span>
          )}
        </div>
        {pct != null && (
          <span style={{
            fontSize: 18, fontWeight: 900, color: mt?.fg || k.primary,
            letterSpacing: '-0.02em', flexShrink: 0,
          }}>
            {pct}%
          </span>
        )}
      </div>

      {pct != null && (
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
            {fr ? 'Rappel libre' : 'Free recall'}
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
            {fr ? 'Lacunes' : 'Gaps'}
          </div>
          <div style={{
            fontSize: 14, fontWeight: 800,
            color: gaps == null ? k.textFaint : gaps > 0 ? '#ea580c' : '#059669',
          }}>
            {gaps != null ? `${gaps}` : '—'}
          </div>
        </div>
      </div>

      {subject.nextReview && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 5,
          fontSize: 10, color: k.textMuted,
        }}>
          <Icons.Clock size={10} style={{ color: k.textFaint }} />
          {fr ? 'Prochaine révision : ' : 'Next review: '}
          <strong style={{
            color: formatNextReview(subject.nextReview, fr) === (fr ? "Aujourd'hui" : 'Today')
              ? '#dc2626' : k.text,
          }}>
            {formatNextReview(subject.nextReview, fr)}
          </strong>
        </div>
      )}

      {subject.docCount != null && (
        <div style={{ marginTop: 6, fontSize: 10, color: k.textFaint }}>
          {subject.docCount} {fr ? 'document(s)' : 'document(s)'}
        </div>
      )}
    </div>
  );
}
