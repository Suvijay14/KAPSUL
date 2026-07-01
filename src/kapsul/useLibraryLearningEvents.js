/**
 * Wire live StudentLibrary chat → POST /api/v1/learning-events (full mastery loop).
 */
import { useCallback, useRef } from 'react';
import { useAuth } from './auth/AuthContext.jsx';
import { postLearningEventLegacy } from './chat-mvp/api.js';
import { matchConceptInGraph } from './chat-mvp/courseGraphAdapter.js';
import { modeToActivityType } from './useEventTracker.js';
import { notifyLearningUpdated } from './student/useLearningState.jsx';

const V1_ACTIVITY = {
  explanation: 'explanation',
  socratic: 'socratic',
  practice: 'practice',
  quiz: 'mini_check',
  flashcard: 'flashcard',
  verification: 'mini_check',
  revision: 'flashcard',
};

export function useLibraryLearningEvents({ sessionId, courseId, knowledgeMap, demoMode }) {
  const { user } = useAuth();
  const turnStartRef = useRef(Date.now());

  const concepts = knowledgeMap?.concepts || [];

  const resolveConcept = useCallback((textOrName) => {
    const matched = matchConceptInGraph(textOrName, concepts);
    if (matched) {
      return { concept_id: matched.id, concept_name: matched.name || matched.label };
    }
    return {
      concept_id: courseId || 'general',
      concept_name: textOrName || courseId || 'general',
    };
  }, [concepts, courseId]);

  const emit = useCallback(async ({
    activityType,
    textOrConcept,
    correct = true,
    misconception,
  }) => {
    if (demoMode || !user?.id || !sessionId) return null;
    const { concept_id, concept_name } = resolveConcept(textOrConcept);
    const payload = {
      session_id: sessionId,
      concept_id,
      concept_name,
      activity_type: V1_ACTIVITY[activityType] || activityType || 'explanation',
      correct: Boolean(correct),
      misconception,
    };
    try {
      const result = await postLearningEventLegacy(payload);
      notifyLearningUpdated();
      console.log('[v1/learning-event]', payload.activity_type, concept_name, result?.new_mastery_pct);
      return result;
    } catch (e) {
      console.error('[v1/learning-event]', e);
      return null;
    }
  }, [demoMode, user?.id, sessionId, resolveConcept]);

  const markTurnStart = useCallback(() => {
    turnStartRef.current = Date.now();
  }, []);

  const onChatTurn = useCallback((text, mode) => {
    markTurnStart();
    return emit({
      activityType: modeToActivityType(mode),
      textOrConcept: text,
      correct: true,
    });
  }, [emit, markTurnStart]);

  const onQuizAnswer = useCallback((questionText, correct) => {
    return emit({
      activityType: 'quiz',
      textOrConcept: questionText,
      correct,
      misconception: correct ? undefined : questionText,
    });
  }, [emit]);

  const onFlashcardReview = useCallback((cardText, knewIt) => {
    return emit({
      activityType: 'flashcard',
      textOrConcept: cardText,
      correct: knewIt,
    });
  }, [emit]);

  const onSocraticAnswer = useCallback((answer) => {
    return emit({
      activityType: 'socratic',
      textOrConcept: answer,
      correct: true,
    });
  }, [emit]);

  return {
    emit,
    onChatTurn,
    onQuizAnswer,
    onFlashcardReview,
    onSocraticAnswer,
    markTurnStart,
  };
}
