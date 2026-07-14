import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { fetchLearningState, fetchScheduledReviews } from '../chat-mvp/api.js';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { seedToLearningState, seedToReviews } from '../../demo/seedAdapter.js';
import { getSeedReviewHint } from '../../demo/seedData.js';

export const FALLBACK_LEARNING_STATE = {
  source: 'no_data_yet',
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
};

const LOAD_PCT = { low: 25, moderate: 50, high: 75, overload: 100 };

const LearningStateCtx = createContext(null);

export function LearningStateProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const { demoMode } = useDemoMode();
  const [learningState, setLearningState] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (authLoading) return;
    if (demoMode) {
      setLearningState(seedToLearningState());
      setReviews(seedToReviews());
      setLoading(false);
      return;
    }
    if (!user?.id) {
      setLearningState(null);
      setReviews([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [state, rev] = await Promise.all([
        fetchLearningState(user.id),
        fetchScheduledReviews(),
      ]);
      if (state) setLearningState(state);
      setReviews(rev?.reviews || []);
    } finally {
      setLoading(false);
    }
  }, [user?.id, demoMode, authLoading]);

  useEffect(() => {
    if (authLoading) {
      setLoading(true);
      return;
    }
    reload();
  }, [reload, authLoading]);

  useEffect(() => {
    const onUpdate = () => { reload(); };
    window.addEventListener('kapsul:learning-updated', onUpdate);
    return () => window.removeEventListener('kapsul:learning-updated', onUpdate);
  }, [reload]);

  const state = demoMode ? seedToLearningState() : (learningState || FALLBACK_LEARNING_STATE);
  const activeReviews = demoMode ? seedToReviews() : reviews;
  const loadPct = state.cognitive_load != null ? (LOAD_PCT[state.cognitive_load] ?? null) : null;
  const masteryPct = state.overall_mastery != null
    ? Math.round(state.overall_mastery * 100)
    : null;
  const nextReview = activeReviews.find((r) => r.scheduled_for >= new Date().toISOString().slice(0, 10));
  const reviewHint = demoMode
    ? getSeedReviewHint()
    : (nextReview
      ? `${nextReview.review_type === 'flashcard' ? 'Flashcards' : 'Rappel'} · ${nextReview.scheduled_for}`
      : null);

  const value = useMemo(() => ({
    state,
    reviews: activeReviews,
    loading: demoMode ? false : (authLoading || loading),
    reload,
    masteryPct,
    loadPct,
    reviewHint,
    isComputed: demoMode || state.source === 'computed',
    hasMasteryData: demoMode || (state.overall_mastery != null && state.source !== 'no_data_yet'),
  }), [state, activeReviews, loading, authLoading, reload, masteryPct, loadPct, reviewHint, demoMode]);

  return (
    <LearningStateCtx.Provider value={value}>{children}</LearningStateCtx.Provider>
  );
}

export function useLearningState() {
  const ctx = useContext(LearningStateCtx);
  if (!ctx) {
    return {
      state: FALLBACK_LEARNING_STATE,
      reviews: [],
      loading: false,
      reload: async () => {},
      masteryPct: null,
      loadPct: null,
      reviewHint: null,
      isComputed: false,
      hasMasteryData: false,
    };
  }
  return ctx;
}

import { invalidateCache } from '../requestCache.js';

export function notifyLearningUpdated() {
  invalidateCache('learning-state:');
  invalidateCache('weakness:');
  invalidateCache('orchestrator:');
  window.dispatchEvent(new CustomEvent('kapsul:learning-updated'));
}
