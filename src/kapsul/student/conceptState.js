/**
 * Concept mastery → Subjects state derivation.
 *
 * Knowledge Gap Map does NOT expose a real score→status function (campaign
 * slots / graph uses only mastered|fading at 0.70). Thresholds below reuse
 * Hub KPI bars from learning_engine:
 *   mastered_concepts: score >= 0.75
 *   gaps / to_review:  score < 0.60
 *
 * 'nonvu' means no displayable mastery yet (zero events OR below display gate).
 */

import { DISPLAY_MIN_MASTERY_EVENTS, hasDisplayableMasteryScore } from './masteryDisplayPolicy.js';

export { DISPLAY_MIN_MASTERY_EVENTS } from './masteryDisplayPolicy.js';

export const MASTERED_THRESHOLD = 0.75;
export const GAP_THRESHOLD = 0.60;

export const CONCEPT_STATE_META = {
  maitrise: { key: 'maitrise', color: '#059669', bg: '#D1FAE5', dot: '#10B981' },
  fragile: { key: 'fragile', color: '#EA580C', bg: '#FFEDD5', dot: '#F97316' },
  confus: { key: 'confus', color: '#DC2626', bg: '#FEE2E2', dot: '#EF4444' },
  nonvu: { key: 'nonvu', color: '#94A3B8', bg: '#F1F5F9', dot: '#CBD5E1' },
};

export const CONCEPT_STATE_ORDER = ['maitrise', 'fragile', 'confus', 'nonvu'];

/**
 * @param {number|null|undefined} masteryScore 0–1 EMA
 * @param {number} eventCount learning_events that touched this concept
 * @returns {'maitrise'|'fragile'|'confus'|'nonvu'}
 */
export function deriveConceptState(masteryScore, eventCount = 0) {
  if (!hasDisplayableMasteryScore(masteryScore, eventCount)) return 'nonvu';
  const score = Number(masteryScore);
  if (score >= MASTERED_THRESHOLD) return 'maitrise';
  if (score >= GAP_THRESHOLD) return 'fragile';
  return 'confus';
}

/** Hub-aligned gap: score < 0.60 among rows with displayable mastery. */
export function isHubGap(masteryScore, eventCount = 0) {
  if (!hasDisplayableMasteryScore(masteryScore, eventCount)) return false;
  return (Number(masteryScore) || 0) < GAP_THRESHOLD;
}
