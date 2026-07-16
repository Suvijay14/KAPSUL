import { masteryTheme } from '../primitives.jsx';

/**
 * Shared three-state mastery header — no surface reimplements the branch.
 * @param {import('./masteryDisplayPolicy.js').deriveMasteryDisplayState} display
 */
export function MasteryPctDisplay({
  display,
  t,
  k,
  loading = false,
  isStale = false,
  onRetry,
  size = 'card',
  tierLabel = null,
}) {
  if (loading) {
    return <span style={{ fontSize: 10, color: k.textFaint }}>…</span>;
  }

  const { phase, masteryPct, eventCount, displayMinEvents } = display || {};
  const mt = masteryPct != null ? masteryTheme(masteryPct) : null;
  const accent = mt?.fg || k.primary;

  if (phase === 'displayable' && masteryPct != null) {
    if (size === 'sidebar') {
      return (
        <span style={{ fontSize: 11, fontWeight: 700, color: k.primary }}>
          {masteryPct}%
          {isStale ? ` · ${t.learningStaleIndicator}` : ''}
        </span>
      );
    }
    if (size === 'hub') {
      return (
        <span style={{
          fontSize: 18, fontWeight: 900, color: accent,
          letterSpacing: '-0.02em', flexShrink: 0,
        }}>
          {masteryPct}%
        </span>
      );
    }
    const pctSize = size === 'panel' ? 28 : 30;
    return (
      <>
        <div style={{
          fontSize: pctSize, fontWeight: 900, color: accent,
          letterSpacing: '-0.03em', lineHeight: 1,
        }}>
          {masteryPct}%
        </div>
        {tierLabel && mt && (
          <span style={{
            fontSize: size === 'panel' ? 11 : 10,
            fontWeight: 700, color: mt.fg,
            background: mt.bg, border: `1px solid ${mt.bd}`,
            padding: size === 'panel' ? '2px 7px' : '1px 6px',
            borderRadius: size === 'panel' ? 5 : 4,
          }}>
            {tierLabel}
          </span>
        )}
      </>
    );
  }

  if (phase === 'below_gate') {
    const line = t.masteryUnlockProgress
      .replace('{count}', String(eventCount))
      .replace('{total}', String(displayMinEvents));
    if (size === 'sidebar' || size === 'card' || size === 'panel') {
      return (
        <span style={{
          fontSize: size === 'sidebar' ? 10 : 11,
          fontWeight: 600,
          color: k.textMuted,
          textAlign: size === 'sidebar' ? 'right' : undefined,
          lineHeight: 1.35,
          maxWidth: size === 'card' ? 90 : undefined,
        }}>
          {line}
        </span>
      );
    }
    return (
      <span style={{ fontSize: 10, color: k.textFaint, fontStyle: 'italic' }}>
        {line}
      </span>
    );
  }

  if (phase === 'fetch_failed') {
    return (
      <button
        type="button"
        onClick={onRetry}
        style={{
          fontSize: size === 'sidebar' ? 10 : 11,
          fontWeight: 700, color: k.primary, background: 'none',
          border: 'none', cursor: 'pointer', fontFamily: 'inherit', padding: 0,
        }}
      >
        {t.learningFetchFailedRetry}
      </button>
    );
  }

  const noActivity = (
    <span style={{
      fontSize: size === 'sidebar' ? 10 : 11,
      fontWeight: 600,
      color: k.textFaint,
      maxWidth: size === 'card' ? 90 : undefined,
      lineHeight: 1.3,
      fontStyle: size === 'hub' ? 'italic' : undefined,
    }}>
      {size === 'summary' ? (t.learningNoActivityYet) : t.learningNoActivityYet}
    </span>
  );
  return noActivity;
}
