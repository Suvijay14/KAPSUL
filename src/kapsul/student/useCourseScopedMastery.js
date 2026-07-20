import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { useKapsul } from '../shell.jsx';
import { fetchLearningState, getStudentLibrary } from '../chat-mvp/api.js';
import { chatPersist } from '../chat-mvp/chatPersist.js';
import { groupDocumentsBySubject, UNCategorized_SUBJECT_KEY } from '../chat-mvp/librarySubjects.js';
import {
  COURSE_CONTEXT_EVENT,
  persistSidebarCourse,
  resolvePersistedSidebarCourse,
  resolveSessionCourseContext,
} from './activeCourseContext.js';
import { seed } from '../../demo/seedData.js';
import {
  EMPTY_LEARNING_STATE,
  FETCH_FAILED,
  mergeLearningFetchResult,
} from './learningStateFetchPolicy.js';
import {
  deriveMasteryDisplayState,
  DISPLAY_MIN_MASTERY_EVENTS,
} from './masteryDisplayPolicy.js';

const FALLBACK_COURSE_STATE = {
  source: EMPTY_LEARNING_STATE.source,
  overall_mastery: null,
  cognitive_load: null,
  weak_concepts: [],
  stale: false,
};

function folderToCourseOption(folder) {
  return {
    courseId: folder.key.startsWith('__') ? folder.key : folder.key.toLowerCase().replace(/\s+/g, '-'),
    subjectLabel: folder.name || folder.key,
  };
}

export function useCourseScopedMastery() {
  const { user, loading: authLoading } = useAuth();
  const { demoMode } = useDemoMode();
  const { lang } = useKapsul();
  const [tick, setTick] = useState(0);
  const [manualCourse, setManualCourseState] = useState(() => resolvePersistedSidebarCourse());
  const [courseState, setCourseState] = useState(null);
  const [loading, setLoading] = useState(false);

  const bump = useCallback(() => setTick((n) => n + 1), []);

  const setManualCourse = useCallback((course) => {
    setManualCourseState(course);
    persistSidebarCourse(course);
  }, []);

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

  useEffect(() => {
    if (demoMode || chatPersist.documentsLoaded) return undefined;
    let cancelled = false;
    getStudentLibrary()
      .then((res) => {
        if (cancelled) return;
        const docs = res?.documents || [];
        chatPersist.documents = docs;
        chatPersist.documentsLoaded = true;
        bump();
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [demoMode, bump]);

  const sessionCourse = useMemo(
    () => resolveSessionCourseContext(chatPersist.documents),
    [tick],
  );

  const pickerOptions = useMemo(() => {
    if (demoMode) {
      return seed.subjects.map((s) => ({
        courseId: s.code.toLowerCase(),
        subjectLabel: s.nom,
      }));
    }
    return groupDocumentsBySubject(chatPersist.documents)
      .filter((f) => f.key !== UNCategorized_SUBJECT_KEY)
      .map(folderToCourseOption);
  }, [demoMode, tick]);

  const fallbackCourse = useMemo(() => {
    if (demoMode || sessionCourse || manualCourse) return null;
    const persisted = resolvePersistedSidebarCourse();
    if (persisted) return persisted;
    if (pickerOptions.length === 1) {
      return { ...pickerOptions[0], sessionId: chatPersist.sessionId || null, source: 'picker' };
    }
    return null;
  }, [demoMode, sessionCourse, manualCourse, pickerOptions, tick]);

  const activeCourse = sessionCourse || manualCourse || fallbackCourse;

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
    if (authLoading) {
      setCourseState(null);
      return;
    }
    if (!user?.id) {
      setCourseState(FALLBACK_COURSE_STATE);
      return;
    }
    setLoading(true);
    try {
      const result = await fetchLearningState(user.id, {
        courseId: activeCourse.courseId,
        subjectLabel: activeCourse.subjectLabel,
        sessionId: activeCourse.sessionId,
        lang,
      });
      setCourseState((prev) => mergeLearningFetchResult(prev, result));
    } finally {
      setLoading(false);
    }
  }, [activeCourse, demoMode, user?.id, authLoading, lang]);

  useEffect(() => {
    if (authLoading) {
      setLoading(true);
      return;
    }
    reload();
  }, [reload, authLoading]);

  const state = courseState || FALLBACK_COURSE_STATE;
  const isFetchFailed = state.source === FETCH_FAILED;
  const isStale = Boolean(state.stale && isFetchFailed);
  const displayMinEvents = state.display_min_mastery_events ?? DISPLAY_MIN_MASTERY_EVENTS;
  const eventCount = state.event_count ?? state.learning_events_count ?? 0;
  const masteryDisplay = deriveMasteryDisplayState({
    overallMastery: state.overall_mastery,
    eventCount,
    displayMinEvents,
    isFetchFailed,
    isStale,
  });
  const {
    hasDisplayableMastery,
    hasEventsBelowGate,
    isNoData,
    masteryPct,
  } = masteryDisplay;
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
    masteryDisplay,
    weakConcepts,
    cognitiveLoad,
    hasData: hasDisplayableMastery,
    hasDisplayableMastery,
    hasEventsBelowGate,
    eventCount,
    displayMinEvents,
    isNoData,
    isFetchFailed,
    isStale,
    reload,
  };
}
