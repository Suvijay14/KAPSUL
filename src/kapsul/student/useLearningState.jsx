import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { fetchLearningState, fetchScheduledReviews, getApiAuthToken, subscribeLearningUpdates, invalidateAuthCaches } from '../chat-mvp/api.js';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { useAppLanguage } from '../i18n/useAppLanguage.js';
import { seedToLearningState, seedToReviews } from '../../demo/seedAdapter.js';
import { getSeedReviewHint } from '../../demo/seedData.js';
import { notifyLearningUpdated } from '../learningNotify.js';
import { BACKEND_WARMING_CLEARED } from '../backendWarming.js';
import {
  EMPTY_LEARNING_STATE,
  FETCH_FAILED,
  mergeLearningFetchResult,
  NO_DATA_YET,
} from './learningStateFetchPolicy.js';

export { notifyLearningUpdated } from '../learningNotify.js';

/** @deprecated Prefer EMPTY_LEARNING_STATE — name kept for existing imports. */
export const FALLBACK_LEARNING_STATE = EMPTY_LEARNING_STATE;

const LOAD_PCT = { low: 25, moderate: 50, high: 75, overload: 100 };

const LearningStateCtx = createContext(null);

export function LearningStateProvider({ children }) {
  const { user, token, loading: authLoading } = useAuth();
  const { demoMode } = useDemoMode();
  const { lang } = useAppLanguage();
  const [learningState, setLearningState] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [reviewsFetchFailed, setReviewsFetchFailed] = useState(false);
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
      setReviewsFetchFailed(false);
      setLoading(false);
      return;
    }
    if (!getApiAuthToken()) {
      console.warn('[kapsul] useLearningState: skipping fetch — no auth token yet', {
        userId: user.id,
      });
      setLearningState((prev) => mergeLearningFetchResult(prev, { ok: false }));
      setReviewsFetchFailed(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [result, rev] = await Promise.all([
        fetchLearningState(user.id, { lang }),
        fetchScheduledReviews({ lang }),
      ]);
      if (!result.ok) {
        const lastErr = typeof window !== 'undefined'
          ? window.__kapsulLastLearningStateError
          : null;
        console.warn('[kapsul] useLearningState: global fetch failed', {
          error: result.error,
          status: lastErr?.status ?? null,
          body: lastErr?.body ?? null,
          hadToken: lastErr?.hadToken ?? Boolean(getApiAuthToken()),
        });
      }
      setLearningState((prev) => mergeLearningFetchResult(prev, result));
      setReviews(rev?.reviews || []);
      setReviewsFetchFailed(false);
    } catch (e) {
      if (e?.status === 401 || /unauthorized/i.test(e?.message || '')) {
        console.warn('[kapsul] useLearningState: scheduled reviews unauthorized');
      } else {
        console.warn('[kapsul] useLearningState: scheduled reviews fetch failed', e?.message);
      }
      setReviews([]);
      setReviewsFetchFailed(true);
    } finally {
      setLoading(false);
    }
  }, [user?.id, token, demoMode, authLoading, lang]);

  useEffect(() => {
    if (authLoading) {
      setLoading(true);
      return;
    }
    reload();
  }, [reload, authLoading]);

  useEffect(() => {
    const onUpdate = () => { reload(); };
    const onWarmingCleared = () => {
      invalidateAuthCaches();
      reload();
    };
    window.addEventListener('kapsul:learning-updated', onUpdate);
    window.addEventListener(BACKEND_WARMING_CLEARED, onWarmingCleared);
    return () => {
      window.removeEventListener('kapsul:learning-updated', onUpdate);
      window.removeEventListener(BACKEND_WARMING_CLEARED, onWarmingCleared);
    };
  }, [reload]);

  useEffect(() => {
    if (authLoading || demoMode || !user?.id) return undefined;
    let cancelled = false;
    const ac = new AbortController();

    const run = () => {
      subscribeLearningUpdates({
        signal: ac.signal,
        onHint: () => {
          if (!cancelled) notifyLearningUpdated();
        },
        onConnected: () => {
          /* reconnect alone must not invalidate — onHint covers real changes */
        },
      }).catch(() => {
        /* closed / aborted */
      }).finally(() => {
        if (cancelled) return;
        setTimeout(run, 1500);
      });
    };
    run();
    return () => {
      cancelled = true;
      ac.abort();
    };
  }, [user?.id, demoMode, authLoading]);

  const state = demoMode ? seedToLearningState() : (learningState || EMPTY_LEARNING_STATE);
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

  const isFetchFailed = state.source === FETCH_FAILED;
  const isStale = Boolean(state.stale && isFetchFailed);

  const value = useMemo(() => ({
    state,
    reviews: activeReviews,
    reviewsFetchFailed,
    loading: demoMode ? false : (authLoading || loading),
    reload,
    masteryPct,
    loadPct,
    reviewHint,
    isComputed: demoMode || state.source === 'computed' || (isStale && state.overall_mastery != null),
    hasMasteryData: demoMode || (
      state.overall_mastery != null
      && state.source !== NO_DATA_YET
    ),
    isFetchFailed,
    isStale,
    conceptMastery: state.concept_mastery || [],
  }), [state, activeReviews, reviewsFetchFailed, loading, authLoading, reload, masteryPct, loadPct, reviewHint, demoMode, isFetchFailed, isStale]);

  return (
    <LearningStateCtx.Provider value={value}>{children}</LearningStateCtx.Provider>
  );
}

export function useLearningState() {
  const ctx = useContext(LearningStateCtx);
  if (!ctx) {
    return {
      state: EMPTY_LEARNING_STATE,
      reviews: [],
      reviewsFetchFailed: false,
      loading: false,
      reload: async () => {},
      masteryPct: null,
      loadPct: null,
      reviewHint: null,
      isComputed: false,
      hasMasteryData: false,
      isFetchFailed: false,
      isStale: false,
      conceptMastery: [],
    };
  }
  return ctx;
}
