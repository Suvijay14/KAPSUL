/**
 * Live StudentLibrary — quiz/flashcard events only.
 * Chat-turn interpretation runs server-side in POST /api/library/chat/{session_id}.
 */
import { useCallback, useRef } from 'react';
import { useAuth } from './auth/AuthContext.jsx';
import { postLearningEventLegacy, getApiAuthToken } from './chat-mvp/api.js';
import { matchConceptInGraph } from './chat-mvp/courseGraphAdapter.js';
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

export function useLibraryLearningEvents({ sessionId, courseId, subjectLabel, knowledgeMap, demoMode }) {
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
    correct = false,
    misconception,
  }) => {
    if (demoMode || !user?.id || !sessionId) return null;
    if (!getApiAuthToken()) {
      console.warn('[v1/learning-event] skipping emit — no auth token', {
        activityType,
        sessionId,
      });
      return null;
    }
    const { concept_id, concept_name } = resolveConcept(textOrConcept);
    const payload = {
      session_id: sessionId,
      concept_id,
      concept_name,
      activity_type: V1_ACTIVITY[activityType] || activityType || 'explanation',
      correct: Boolean(correct),
      misconception,
    };
    if (courseId) payload.course_id = courseId;
    if (subjectLabel) payload.subject_label = subjectLabel;
    try {
      const result = await postLearningEventLegacy(payload);
      notifyLearningUpdated();
      console.log('[v1/learning-event]', payload.activity_type, concept_name, result?.new_mastery_pct);
      return result;
    } catch (e) {
      const msg = e?.message || String(e);
      const status = e?.status;
      if (status === 401 || /unauthorized|401/i.test(msg)) {
        console.warn('[v1/learning-event] unauthorized — session may have expired', {
          activityType: payload.activity_type,
          concept_name,
        });
        return null;
      }
      console.error('[v1/learning-event]', msg, payload.activity_type, concept_name);
      if (e?.name === 'AbortError' || /temps|timeout|abort/i.test(msg)) {
        throw new Error(msg);
      }
      return null;
    }
  }, [demoMode, user?.id, sessionId, courseId, subjectLabel, resolveConcept]);

  const markTurnStart = useCallback(() => {
    turnStartRef.current = Date.now();
  }, []);

  const onChatTurn = useCallback(() => {
    // Interpretation + mastery update handled by backend library chat endpoint.
    return Promise.resolve(null);
  }, []);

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
    // Socratic path: interpretation not yet on /api/socratic — no bogus correct:true event.
    markTurnStart();
    return Promise.resolve(null);
  }, [markTurnStart]);

  const onMiniCheckComplete = useCallback(async ({
    score,
    total,
    conceptId: eventConceptId,
    messageId,
  }) => {
    await emit({
      activityType: 'mini_check_completed',
      textOrConcept: eventConceptId || 'general',
      correct: total > 0 && score / total >= 0.67,
    });
    return { score, total, conceptId: eventConceptId, messageId };
  }, [emit]);

  return {
    emit,
    onChatTurn,
    onQuizAnswer,
    onFlashcardReview,
    onSocraticAnswer,
    onMiniCheckComplete,
    markTurnStart,
  };
}
