import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { fetchLearningState, fetchScheduledReviews } from '../chat-mvp/api.js';

export const FALLBACK_LEARNING_STATE = {
  source: 'default',
  overall_mastery: 0.71,
  cognitive_load: 'moderate',
  zpd_state: 'optimal',
  kpis: {
    recall_rate: 0.74,
    mastered_concepts: 28,
    next_deadline_days: 2,
    quizzes_done: 0,
    to_review: 7,
  },
  subjects: [],
  daily_priorities: [],
  interleaved_recommendation: null,
};

const LOAD_PCT = { low: 25, moderate: 50, high: 75, overload: 100 };

const LearningStateCtx = createContext(null);

export function LearningStateProvider({ children }) {
  const { user } = useAuth();
  const [learningState, setLearningState] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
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
  }, [user?.id]);

  useEffect(() => { reload(); }, [reload]);

  useEffect(() => {
    const onUpdate = () => { reload(); };
    window.addEventListener('kapsul:learning-updated', onUpdate);
    return () => window.removeEventListener('kapsul:learning-updated', onUpdate);
  }, [reload]);

  const state = learningState || FALLBACK_LEARNING_STATE;
  const loadPct = LOAD_PCT[state.cognitive_load] ?? 50;
  const masteryPct = Math.round((state.overall_mastery ?? 0.71) * 100);
  const nextReview = reviews.find((r) => r.scheduled_for >= new Date().toISOString().slice(0, 10));
  const reviewHint = nextReview
    ? `${nextReview.review_type === 'flashcard' ? 'Flashcards' : 'Rappel'} · ${nextReview.scheduled_for}`
    : null;

  const value = useMemo(() => ({
    state,
    reviews,
    loading,
    reload,
    masteryPct,
    loadPct,
    reviewHint,
    isComputed: state.source === 'computed',
  }), [state, reviews, loading, reload, masteryPct, loadPct, reviewHint]);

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
      masteryPct: 71,
      loadPct: 50,
      reviewHint: null,
      isComputed: false,
    };
  }
  return ctx;
}

export function notifyLearningUpdated() {
  window.dispatchEvent(new CustomEvent('kapsul:learning-updated'));
}
