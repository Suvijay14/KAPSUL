import { assignSubjectPalette } from './subjectPalette.js';
import { deriveConceptState, CONCEPT_STATE_ORDER } from './conceptState.js';
import { resolveConceptLabel } from '../chat-mvp/courseGraphAdapter.js';
import {
  formatUpcomingReview,
  formatLastSeen,
  formatRevisionDate,
} from './relativeDateLabels.js';
import { slugCourse } from './subjectCourses.js';
import {
  computeCourseMasteryPct,
  courseEventTotal,
  deriveMasteryDisplayState,
  DISPLAY_MIN_MASTERY_EVENTS,
} from './masteryDisplayPolicy.js';

/** Map scheduled_reviews.review_type → Subjects TYPE_META keys. */
const REVIEW_TYPE_MAP = {
  recall: 'recall',
  flashcard: 'recall',
  spaced: 'spaced',
  sm2_auto: 'spaced',
  sm2: 'spaced',
  interleave: 'interleave',
  interleaved: 'interleave',
  sleep: 'sleep',
  micro: 'sleep',
};

export const REVIEW_TYPE_META = {
  spaced: { color: '#2563eb', labelKey: 'reviewTypeSpaced' },
  recall: { color: '#059669', labelKey: 'reviewTypeRecall' },
  interleave: { color: '#f97316', labelKey: 'reviewTypeInterleave' },
  sleep: { color: '#9333ea', labelKey: 'reviewTypeSleep' },
};

function scoreToPct(score) {
  if (score == null || Number.isNaN(Number(score))) return null;
  const n = Number(score);
  return Math.round(n <= 1 ? n * 100 : n);
}

function conceptMatchesCourse(row, courseId, subjectLabel) {
  const cid = (courseId || '').trim().toLowerCase();
  const subj = (subjectLabel || '').trim().toLowerCase();
  const rowCid = (row.course_id || '').trim().toLowerCase();
  const rowCourse = (row.course || '').trim().toLowerCase();
  if (rowCid && cid && rowCid === cid) return true;
  if (subj && rowCourse === subj) return true;
  if (cid && rowCourse && slugCourse(rowCourse) === cid) return true;
  if (subj && rowCid && slugCourse(subj) === rowCid) return true;
  if (subj && rowCourse && slugCourse(rowCourse) === slugCourse(subj)) return true;
  return false;
}

/**
 * Build per-concept rows from mastery (+ optional Graph 1 names for nonvu).
 */
export function buildConceptRows(masteryRows, graphConcepts, fr) {
  const graphById = new Map(
    (graphConcepts || [])
      .filter((g) => g.id || g.concept_id)
      .map((g) => [String(g.id || g.concept_id), g]),
  );
  const byId = new Map();
  for (const g of graphConcepts || []) {
    const id = g.id || g.concept_id;
    if (!id) continue;
    byId.set(String(id), {
      id: String(id),
      notion: resolveConceptLabel(g, fr) || String(id),
      mastery_score: null,
      event_count: 0,
      last_reviewed: null,
    });
  }
  for (const row of masteryRows || []) {
    const id = row.concept_id || row.concept || row.id;
    if (!id) continue;
    const key = String(id);
    const graphHit = graphById.get(key);
    const existing = byId.get(key) || {
      id: key,
      notion: resolveConceptLabel(graphHit || row, fr) || row.concept || row.concept_name || key,
      mastery_score: null,
      event_count: 0,
      last_reviewed: null,
    };
    existing.notion = graphHit
      ? resolveConceptLabel(graphHit, fr)
      : (row.concept || row.concept_name || existing.notion);
    existing.mastery_score = row.mastery_score ?? row.mastery ?? existing.mastery_score;
    existing.event_count = Number(row.event_count) || 0;
    existing.last_reviewed = row.last_reviewed || row.updated_at || null;
    byId.set(key, existing);
  }

  return [...byId.values()].map((c) => {
    const state = deriveConceptState(c.mastery_score, c.event_count);
    const pct = scoreToPct(c.mastery_score);
    const seen = formatLastSeen(c.last_reviewed, fr);
    return {
      id: c.id,
      notion: c.notion,
      state,
      pct,
      lastSeen: seen.label,
      lastSeenNever: seen.never,
      eventCount: c.event_count,
    };
  });
}

function normalizeRevisions(reviews, courseId, subjectLabel, conceptIds, conceptNames, fr) {
  const nameSet = new Set([...(conceptNames || [])].map((n) => String(n).toLowerCase()).filter(Boolean));
  const matched = (reviews || []).filter((r) => {
    const rCid = (r.course_id || '').trim().toLowerCase();
    const cid = (courseId || '').trim().toLowerCase();
    if (rCid && cid && rCid === cid) return true;
    if (rCid && subjectLabel && (slugCourse(subjectLabel) === rCid || subjectLabel.toLowerCase() === rCid)) {
      return true;
    }
    if (r.concept_id && conceptIds.has(r.concept_id)) return true;
    const rName = (r.concept_name || r.concept_id || '').trim().toLowerCase();
    if (rName && nameSet.has(rName)) return true;
    return false;
  });

  const sorted = [...matched].sort((a, b) => String(a.scheduled_for).localeCompare(String(b.scheduled_for)));
  return sorted.slice(0, 5).map((r) => {
    const rawType = String(r.review_type || 'recall').toLowerCase();
    const type = REVIEW_TYPE_MAP[rawType] || 'recall';
    const when = formatUpcomingReview(r.scheduled_for, fr);
    return {
      id: r.id || `${r.concept_id}-${r.scheduled_for}`,
      conceptId: r.concept_id || null,
      date: formatRevisionDate(r.scheduled_for, fr),
      notion: r.concept_name || r.concept_id || '—',
      type,
      // scheduled_reviews has no duration estimate — omit rather than invent.
      mins: null,
      urgent: Boolean(when?.isToday || when?.isOverdue),
      scheduledFor: r.scheduled_for,
      isToday: Boolean(when?.isToday),
      isOverdue: Boolean(when?.isOverdue),
    };
  });
}

/**
 * Normalize library card + learning-state + concepts + reviews into Subjects contract.
 *
 * @param {object} card from buildRealSubjectCards
 * @param {object} opts
 * @param {object[]} opts.masteryRows concept_mastery for this course
 * @param {object[]} [opts.graphConcepts] Graph 1 concepts (optional)
 * @param {object[]} opts.reviews scheduled_reviews
 * @param {boolean} opts.fr
 */
export function normalizeSubject(card, {
  masteryRows = [],
  graphConcepts = null,
  reviews = [],
  fr = true,
} = {}) {
  const courseId = card.courseId || card.course_id || slugCourse(card.name);
  const palette = assignSubjectPalette(courseId);
  const courseMastery = (masteryRows || []).filter((row) => (
    conceptMatchesCourse(row, courseId, card.name)
  ));

  const concepts = buildConceptRows(
    courseMastery.length ? courseMastery : masteryRows.filter((r) => conceptMatchesCourse(r, courseId, card.name)),
    graphConcepts,
    fr,
  );

  const conceptIds = new Set(concepts.map((c) => c.id));
  const conceptNames = concepts.map((c) => c.notion);
  const revisions = normalizeRevisions(reviews, courseId, card.name, conceptIds, conceptNames, fr);

  const nextFromReviews = revisions[0]?.scheduledFor || null;
  const nextInfo = formatUpcomingReview(nextFromReviews, fr);

  // pct: course-level display gate (sum of concept events), not per-concept gate.
  const courseEventCount = card.eventCount ?? courseEventTotal(courseMastery);
  let pct = card.masteryPct;
  if (pct == null && courseMastery.length) {
    pct = computeCourseMasteryPct(courseMastery, courseEventCount);
  }
  const masteryDisplay = deriveMasteryDisplayState({
    masteryPct: pct,
    eventCount: courseEventCount,
    displayMinEvents: card.displayMinEvents ?? DISPLAY_MIN_MASTERY_EVENTS,
  });
  pct = masteryDisplay.masteryPct;

  // gaps: Hub definition (score < 0.60) when provided; else confus count among seen concepts.
  // State-based (confus+nonvu) can disagree with Hub — see task report.
  const gapsHub = card.gaps;
  const gapsState = concepts.filter((c) => c.state === 'confus' || c.state === 'nonvu').length;
  const gaps = gapsHub != null ? gapsHub : gapsState;

  const stateCount = Object.fromEntries(CONCEPT_STATE_ORDER.map((k) => [k, 0]));
  for (const c of concepts) {
    if (stateCount[c.state] != null) stateCount[c.state] += 1;
  }

  const topWeak = [...concepts]
    .filter((c) => c.state !== 'maitrise')
    .sort((a, b) => (a.pct - b.pct) || a.notion.localeCompare(b.notion))
    .slice(0, 3);

  const recallRate = card.recallRate != null
    ? Math.round(card.recallRate * (card.recallRate <= 1 ? 100 : 1))
    : null;

  const out = {
    id: courseId,
    label: card.name,
    ...palette,
    pct: pct != null ? pct : null,
    recallRate,
    gaps: gaps != null ? gaps : null,
    gapsState,
    nextReview: nextInfo?.label || null,
    nextReviewIsToday: Boolean(nextInfo?.isToday),
    nextReviewIsOverdue: Boolean(nextInfo?.isOverdue),
    nextReviewAt: nextFromReviews,
    exam: null,
    examUrgent: false,
    concepts,
    revisions,
    stateCount,
    topWeak,
    docCount: card.docCount ?? null,
    chunkCount: card.chunkCount ?? null,
    documents: card.documents || [],
    courseId,
    name: card.name,
    masteryPct: pct,
    eventCount: courseEventCount,
    masteryDisplay,
  };

  // description omitted — courses endpoint has no description field today.
  return out;
}

export function filterMasteryForCourse(masteryRows, courseId, subjectLabel) {
  return (masteryRows || []).filter((row) => conceptMatchesCourse(row, courseId, subjectLabel));
}
