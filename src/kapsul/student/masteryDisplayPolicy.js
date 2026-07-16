/**
 * Must stay aligned with learning_engine.DISPLAY_MIN_MASTERY_EVENTS.
 * EMA prior weight (1 - alpha)^n drops below 10% at n=11 for alpha=0.22.
 */
export const DISPLAY_MIN_MASTERY_EVENTS = 11;

export function hasDisplayableMasteryScore(masteryScore, eventCount = 0) {
  const events = Number(eventCount) || 0;
  if (events < DISPLAY_MIN_MASTERY_EVENTS) return false;
  return masteryScore != null && !Number.isNaN(Number(masteryScore));
}
