/**
 * P1 — LearningEvent tracker for the student app (Graph 3).
 * Posts normalized events to POST /api/learning-events — no scoring on the server.
 */
import { useCallback, useRef } from 'react';
import { useAuth } from './auth/AuthContext.jsx';
import { postLearningEvent } from './chat-mvp/api.js';

/** Map chat UI modes → spec activityType values. */
export function modeToActivityType(mode) {
  const map = {
    explication: 'explanation',
    explanation: 'explanation',
    socratique: 'socratic',
    socratic: 'socratic',
    entrainement: 'practice',
    practice: 'practice',
    verification: 'quiz',
    check: 'quiz',
    revision: 'flashcard',
    recall: 'flashcard',
    rappel_libre: 'free_recall',
    debat: 'debate',
    entrelacement: 'practice',
    teach_back: 'free_recall',
    metacognition: 'explanation',
    correction: 'practice',
  };
  return map[mode] || 'explanation';
}

export function useEventTracker(courseId) {
  const { user } = useAuth();
  const turnStartRef = useRef(Date.now());

  const track = useCallback(async ({
    activityType,
    targetType = 'concept',
    targetId,
    score,
    timeSpentSec,
    attempts = 1,
    hintsRequested = 0,
    selfReportedDifficulty,
    selfReportedConfidence,
    selfReportedEffort,
    freeTextAnswer,
    eventType,
    idempotencyKey,
    sessionId,
    guidanceLevel,
    courseId: eventCourseId,
  }) => {
    if (!user?.id) {
      console.warn('[useEventTracker] skipped — not authenticated');
      return null;
    }
    const resolvedCourseId = eventCourseId || courseId;
    if (!resolvedCourseId) {
      console.warn('[useEventTracker] skipped — missing courseId');
      return null;
    }
    const payload = {
      userId: user.id,
      courseId: resolvedCourseId,
      activityType,
      targetType,
      targetId: targetId || resolvedCourseId,
      score,
      timeSpentSec,
      attempts,
      hintsRequested,
      selfReportedDifficulty,
      selfReportedConfidence,
      selfReportedEffort,
      freeTextAnswer,
      eventType,
      idempotencyKey,
      sessionId,
      guidanceLevel,
    };
    try {
      const result = await postLearningEvent(payload);
      console.log('[LearningEvent]', activityType, result?.eventId);
      return result;
    } catch (e) {
      console.error('[LearningEvent]', activityType, e);
      return null;
    }
  }, [user?.id, courseId]);

  const markTurnStart = useCallback(() => {
    turnStartRef.current = Date.now();
  }, []);

  const elapsedSec = useCallback(() => {
    return Math.max(0, Math.round((Date.now() - turnStartRef.current) / 1000));
  }, []);

  return { track, markTurnStart, elapsedSec, userId: user?.id };
}
