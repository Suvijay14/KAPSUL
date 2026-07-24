import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchAdminStudents, fetchLearningEvents, fetchStudentSessions } from '../analytics-api.js';
import { fetchLearningState } from '../../chat-mvp/api.js';
import {
  DEMO_STUDENT_ID,
  buildDemoProfile,
  computeLearnerProfile,
  filterRealStudents,
  pickDefaultStudentId,
} from '../analytics/computeLearnerProfile.js';

/**
 * Load student roster + per-student learning data for the Measurement Framework page.
 */
export function useLearnerProfileData(demoScores) {
  const [students, setStudents] = useState([]);
  const [rosterLoading, setRosterLoading] = useState(true);
  const [rosterError, setRosterError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const [rawData, setRawData] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setRosterLoading(true);
    setRosterError(null);

    fetchAdminStudents()
      .then((data) => {
        if (cancelled) return;
        const list = filterRealStudents(data?.students || []);
        setStudents(list);
        const defaultId = pickDefaultStudentId(list);
        setSelectedId(defaultId || DEMO_STUDENT_ID);
      })
      .catch((err) => {
        if (!cancelled) {
          setStudents([]);
          setRosterError(err?.message || 'Failed to load students');
          setSelectedId(DEMO_STUDENT_ID);
        }
      })
      .finally(() => {
        if (!cancelled) setRosterLoading(false);
      });

    return () => { cancelled = true; };
  }, []);

  const loadProfile = useCallback(async (userId) => {
    if (!userId || userId === DEMO_STUDENT_ID) {
      setRawData(null);
      setProfileError(null);
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);
    setProfileError(null);

    try {
      const [stateResult, eventsData, sessionsData] = await Promise.all([
        fetchLearningState(userId, { lang: 'fr' }),
        fetchLearningEvents(userId, { limit: 100 }),
        fetchStudentSessions(userId),
      ]);

      if (!stateResult.ok) {
        throw new Error(stateResult.error || 'learning-state failed');
      }

      setRawData({
        concepts: stateResult.data?.concept_mastery || [],
        events: eventsData?.events || [],
        sessions: sessionsData?.sessions || [],
        learningEventsCount: stateResult.data?.learning_events_count || 0,
      });
    } catch (err) {
      setRawData(null);
      setProfileError(err?.message || 'Failed to load profile data');
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile(selectedId);
  }, [selectedId, loadProfile]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedId) || null,
    [students, selectedId],
  );

  const isDemo = selectedId === DEMO_STUDENT_ID;

  const profile = useMemo(() => {
    if (isDemo) {
      return buildDemoProfile(demoScores);
    }
    if (!rawData) {
      return null;
    }
    return computeLearnerProfile(rawData);
  }, [isDemo, demoScores, rawData]);

  const hasSessionsAvailable = useMemo(
    () => students.some((s) => (s.session_count || 0) > 0),
    [students],
  );

  return {
    students,
    rosterLoading,
    rosterError,
    selectedId,
    setSelectedId,
    selectedStudent,
    isDemo,
    profile,
    profileLoading,
    profileError,
    hasSessionsAvailable,
    reloadProfile: () => loadProfile(selectedId),
  };
}
