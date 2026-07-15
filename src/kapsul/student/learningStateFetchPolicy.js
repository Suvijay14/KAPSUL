/**
 * Pure learning-state fetch outcome policy.
 * Keep in sync with tests/test_learning_state_fetch_status.py
 *
 * no_data_yet  — DB answered; account genuinely empty (honest).
 * fetch_failed — request failed; never treat as empty progress.
 */

export const NO_DATA_YET = 'no_data_yet';
export const FETCH_FAILED = 'fetch_failed';
export const COMPUTED = 'computed';

/** Empty account — honest zeros/nulls after a successful fetch. */
export const EMPTY_LEARNING_STATE = {
  source: NO_DATA_YET,
  overall_mastery: null,
  cognitive_load: null,
  zpd_state: null,
  kpis: {
    recall_rate: null,
    mastered_concepts: 0,
    next_deadline_days: null,
    quizzes_done: 0,
    to_review: 0,
  },
  subjects: [],
  daily_priorities: [],
  interleaved_recommendation: null,
  concept_mastery: [],
  learning_events_count: 0,
  stale: false,
};

/**
 * Failed fetch with no prior successful payload.
 * Numeric slots stay null — NEVER invent 0% where a number goes.
 */
export const FETCH_FAILED_LEARNING_STATE = {
  source: FETCH_FAILED,
  overall_mastery: null,
  cognitive_load: null,
  zpd_state: null,
  kpis: {
    recall_rate: null,
    mastered_concepts: null,
    next_deadline_days: null,
    quizzes_done: null,
    to_review: null,
  },
  subjects: [],
  daily_priorities: [],
  interleaved_recommendation: null,
  concept_mastery: [],
  learning_events_count: null,
  stale: false,
};

export function hasDisplayableMastery(state) {
  if (!state) return false;
  return state.overall_mastery != null;
}

/**
 * @param {object|null} previous — last known state (may be null)
 * @param {{ ok: boolean, data?: object|null }} result — fetchLearningState result
 */
export function mergeLearningFetchResult(previous, result) {
  if (result?.ok && result.data) {
    return { ...result.data, stale: false };
  }
  if (result?.ok && !result.data) {
    // Successful HTTP with empty body — treat as honest empty, not failure.
    return { ...EMPTY_LEARNING_STATE };
  }
  // Fetch failed
  if (previous && hasDisplayableMastery(previous)) {
    return {
      ...previous,
      source: FETCH_FAILED,
      stale: true,
    };
  }
  if (previous && previous.source === FETCH_FAILED && previous.stale) {
    return previous;
  }
  return { ...FETCH_FAILED_LEARNING_STATE };
}

/** Cache must never store this shape as a successful empty account. */
export function isCacheableLearningPayload(data) {
  if (!data || typeof data !== 'object') return false;
  if (data.source === FETCH_FAILED) return false;
  return true;
}
