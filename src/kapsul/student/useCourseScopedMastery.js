import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { fetchLearningState } from '../chat-mvp/api.js';
import { chatPersist } from '../chat-mvp/chatPersist.js';
import { groupDocumentsBySubject } from '../chat-mvp/librarySubjects.js';
import {
  COURSE_CONTEXT_EVENT,
  resolveSessionCourseContext,
} from './activeCourseContext.js';
import { seed } from '../../demo/seedData.js';

const FALLBACK_COURSE_STATE = {
  source: 'no_data_yet',
  overall_mastery: null,
  cognitive_load: null,
  weak_concepts: [],
};

export function useCourseScopedMastery() {
  const { user } = useAuth();
  const { demoMode } = useDemoMode();
  const [tick, setTick] = useState(0);
  const [manualCourse, setManualCourse] = useState(null);
  const [courseState, setCourseState] = useState(null);
  const [loading, setLoading] = useState(false);

  const bump = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    const onCtx = () => bump();
    const onLearn = () => bump();
    window.addEventListener(COURSE_CONTEXT_EVENT, onCtx);
    window.addEventListener('kapsul:learning-updated', onLearn);
    return () => {
      window.removeEventListener(COURSE_CONTEXT_EVENT, onCtx);
      window.removeEventListener('kapsul:learning-updated', onLearn);
    };
  }, [bump]);

  const sessionCourse = useMemo(
    () => resolveSessionCourseContext(chatPersist.documents),
    [tick],
  );

  const activeCourse = sessionCourse || manualCourse;

  const pickerOptions = useMemo(() => {
    if (demoMode) {
      return seed.subjects.map((s) => ({
        courseId: s.code.toLowerCase(),
        subjectLabel: s.nom,
      }));
    }
    return groupDocumentsBySubject(chatPersist.documents).map((f) => ({
      courseId: f.key.startsWith('__') ? f.key : f.key.toLowerCase().replace(/\s+/g, '-'),
      subjectLabel: f.name || f.key,
    }));
  }, [demoMode, tick]);

  const reload = useCallback(async () => {
    if (!activeCourse) {
      setCourseState(null);
      return;
    }
    if (demoMode) {
      const match = seed.subjects.find(
        (s) => s.nom === activeCourse.subjectLabel || s.code === activeCourse.courseId,
      );
      setCourseState({
        source: 'computed',
        course_id: activeCourse.courseId,
        subject_label: activeCourse.subjectLabel,
        overall_mastery: match ? match.mastery / 100 : 0.45,
        cognitive_load: 'moderate',
        weak_concepts: (match?.top || []).slice(0, 5).map((n) => ({
          name: n.n,
          score: (n.p ?? 40) / 100,
        })),
        concept_count: match?.notions || 0,
      });
      return;
    }
    if (!user?.id) {
      setCourseState(FALLBACK_COURSE_STATE);
      return;
    }
    setLoading(true);
    try {
      const data = await fetchLearningState(user.id, {
        courseId: activeCourse.courseId,
        subjectLabel: activeCourse.subjectLabel,
        sessionId: activeCourse.sessionId,
      });
      setCourseState(data || FALLBACK_COURSE_STATE);
    } finally {
      setLoading(false);
    }
  }, [activeCourse, demoMode, user?.id]);

  useEffect(() => { reload(); }, [reload]);

  const state = courseState || FALLBACK_COURSE_STATE;
  const hasData = state.source === 'computed' && state.overall_mastery != null;
  const masteryPct = hasData ? Math.round(state.overall_mastery * 100) : null;
  const weakConcepts = state.weak_concepts || [];
  const cognitiveLoad = state.cognitive_load || null;

  return {
    activeCourse,
    sessionCourse,
    pickerOptions,
    manualCourse,
    setManualCourse,
    state,
    loading,
    masteryPct,
    weakConcepts,
    cognitiveLoad,
    hasData,
    isNoData: !hasData,
    reload,
  };
}
