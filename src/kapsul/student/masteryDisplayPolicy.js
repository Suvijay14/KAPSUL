/**
 * Must stay aligned with learning_engine.DISPLAY_MIN_MASTERY_EVENTS.
 * EMA prior weight (1 - alpha)^n drops below 10% at n=11 for alpha=0.22.
 */
export const DISPLAY_MIN_MASTERY_EVENTS = 11;

/** @typedef {'no_events' | 'below_gate' | 'displayable' | 'fetch_failed'} MasteryDisplayPhase */

export function hasDisplayableMasteryScore(masteryScore, eventCount = 0) {
  const events = Number(eventCount) || 0;
  if (events < DISPLAY_MIN_MASTERY_EVENTS) return false;
  return masteryScore != null && !Number.isNaN(Number(masteryScore));
}

/** Sum concept-level event_count for one course (matches learning_engine._mastery_event_total). */
export function courseEventTotal(conceptRows = []) {
  return (conceptRows || []).reduce(
    (n, row) => n + (Number(row.event_count) || 0),
    0,
  );
}

/**
 * Course-level % — gate on total course events, not per-concept events.
 * Uses internal/raw scores from any concept row that has evidence.
 */
export function computeCourseMasteryPct(conceptRows = [], courseEventCount = null) {
  const events = courseEventCount ?? courseEventTotal(conceptRows);
  if (events < DISPLAY_MIN_MASTERY_EVENTS) return null;
  const scores = (conceptRows || [])
    .map((row) => row.mastery_score_internal ?? row.mastery_score ?? row.mastery)
    .filter((s) => s != null && !Number.isNaN(Number(s)))
    .map(Number);
  if (!scores.length) return null;
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  return Math.round(avg * (avg <= 1 ? 100 : 1));
}

function normalizePct(value) {
  if (value == null || Number.isNaN(Number(value))) return null;
  const n = Number(value);
  return Math.round(n * (n <= 1 ? 100 : 1));
}

export function deriveMasteryDisplayState({
  overallMastery = null,
  masteryPct = null,
  eventCount = 0,
  displayMinEvents = DISPLAY_MIN_MASTERY_EVENTS,
  isFetchFailed = false,
  isStale = false,
} = {}) {
  const events = Number(eventCount) || 0;
  const min = Number(displayMinEvents) || DISPLAY_MIN_MASTERY_EVENTS;
  const failed = Boolean(isFetchFailed && !isStale);

  let pct = null;
  if (events >= min) {
    if (masteryPct != null) pct = normalizePct(masteryPct);
    else if (overallMastery != null) pct = normalizePct(overallMastery);
  }

  const hasDisplayableMastery = pct != null;
  const hasEventsBelowGate = !failed && !hasDisplayableMastery && events > 0 && events < min;
  const isNoData = !failed && !hasDisplayableMastery && !hasEventsBelowGate;

  /** @type {MasteryDisplayPhase} */
  let phase = 'no_events';
  if (failed) phase = 'fetch_failed';
  else if (hasDisplayableMastery) phase = 'displayable';
  else if (hasEventsBelowGate) phase = 'below_gate';

  return {
    phase,
    masteryPct: pct,
    hasDisplayableMastery,
    hasEventsBelowGate,
    isNoData,
    eventCount: events,
    displayMinEvents: min,
  };
}

/** Hub / library card — derive display from merged subject fields + optional concept rows. */
export function deriveCardMasteryDisplay(card, conceptRows = []) {
  const courseEventCount = card?.eventCount ?? courseEventTotal(conceptRows);
  const pct = card?.masteryPct ?? card?.masteryDisplay?.masteryPct
    ?? computeCourseMasteryPct(conceptRows, courseEventCount);
  return deriveMasteryDisplayState({
    masteryPct: pct,
    eventCount: courseEventCount,
    displayMinEvents: card?.displayMinEvents ?? DISPLAY_MIN_MASTERY_EVENTS,
    isFetchFailed: card?.isFetchFailed,
    isStale: card?.isStale,
  });
}
