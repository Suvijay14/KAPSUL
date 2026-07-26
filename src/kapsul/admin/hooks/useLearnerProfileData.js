import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchAdminStudents, fetchLearningEvents, fetchStudentSessions } from '../analytics-api.js';
import { fetchLearningState } from '../../chat-mvp/api.js';
import { useAdminDemoMode } from '../AdminDemoModeContext.jsx';
import {
  DEMO_STUDENT_ID,
  DEMO_STUDENT_IDS,
  DEMO_STUDENT_SCORES,
  buildDemoProfile,
  computeLearnerProfile,
  filterRealStudents,
  isDemoStudentId,
} from '../analytics/computeLearnerProfile.js';
import { getDemoNarrativeProfile } from '../data/demoStudentProfiles.js';

const DEMO_SELECTOR_OPTIONS = [
  { id: DEMO_STUDENT_IDS.ETU001, labelKey: 'referentielPage.studentSelector.demoEtu001' },
  { id: DEMO_STUDENT_IDS.ETU002, labelKey: 'referentielPage.studentSelector.demoEtu002' },
  { id: DEMO_STUDENT_IDS.ETU003, labelKey: 'referentielPage.studentSelector.demoEtu003' },
  { id: DEMO_STUDENT_IDS.ETU004, labelKey: 'referentielPage.studentSelector.demoEtu004' },
];

/**
 * Load student roster + per-student learning data for the Measurement Framework page.
 */
export function useLearnerProfileData() {
  const { demoMode } = useAdminDemoMode();
  const [searchParams] = useSearchParams();
  const [students, setStudents] = useState([]);
  const [rosterLoading, setRosterLoading] = useState(!demoMode);
  const [selectedId, setSelectedId] = useState(DEMO_STUDENT_ID);
  const [profileLoading, setProfileLoading] = useState(false);
  const [rawData, setRawData] = useState(null);

  useEffect(() => {
    if (demoMode) {
      setStudents([]);
      setRosterLoading(false);
      setSelectedId((prev) => (isDemoStudentId(prev) ? prev : DEMO_STUDENT_ID));
      return undefined;
    }

    let cancelled = false;
    setRosterLoading(true);

    fetchAdminStudents()
      .then((data) => {
        if (cancelled) return;
        const real = filterRealStudents(data?.students || []);
        setStudents(real);
        setSelectedId((prev) => {
          if (real.length && isDemoStudentId(prev)) return real[0].id;
          return prev;
        });
      })
      .catch(() => {
        if (!cancelled) setStudents([]);
      })
      .finally(() => {
        if (!cancelled) setRosterLoading(false);
      });

    return () => { cancelled = true; };
  }, [demoMode]);

  useEffect(() => {
    const fromUrl = searchParams.get('student');
    if (fromUrl) setSelectedId(fromUrl);
  }, [searchParams]);

  const loadProfile = useCallback(async (userId) => {
    if (!userId || isDemoStudentId(userId)) {
      setRawData(null);
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);

    try {
      const [stateResult, eventsData, sessionsData] = await Promise.all([
        fetchLearningState(userId, { lang: 'fr' }).catch(() => ({ ok: false, status: 401 })),
        fetchLearningEvents(userId, { limit: 100 }).catch(() => ({ events: [] })),
        fetchStudentSessions(userId).catch(() => ({ sessions: [] })),
      ]);

      const concepts = stateResult.ok
        ? (stateResult.data?.concept_mastery || [])
        : [];
      const events = eventsData?.events || [];
      const sessions = sessionsData?.sessions || [];

      setRawData({
        concepts,
        events,
        sessions,
        learningEventsCount: stateResult.ok
          ? (stateResult.data?.learning_events_count || events.length)
          : events.length,
        stateUnavailable: !stateResult.ok,
      });
    } catch {
      setRawData({ concepts: [], events: [], sessions: [], learningEventsCount: 0, stateUnavailable: true });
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

  const isDemo = demoMode || isDemoStudentId(selectedId);

  const demoScores = DEMO_STUDENT_SCORES[selectedId] || DEMO_STUDENT_SCORES[DEMO_STUDENT_ID];

  const profile = useMemo(() => {
    if (isDemo) {
      const base = buildDemoProfile(demoScores, selectedId);
      return {
        ...base,
        narrativeProfile: getDemoNarrativeProfile(selectedId),
      };
    }
    if (!rawData) {
      return null;
    }
    return computeLearnerProfile(rawData);
  }, [isDemo, demoScores, selectedId, rawData]);

  const selectorOptions = useMemo(() => {
    if (demoMode) {
      return DEMO_SELECTOR_OPTIONS.map((opt) => ({ ...opt, isDemo: true }));
    }
    return students.map((s) => ({
      id: s.id,
      labelKey: null,
      label: `${s.full_name || s.email || s.id} · ${s.email || ''}`,
      isDemo: false,
      student: s,
    }));
  }, [demoMode, students]);

  return {
    students,
    rosterLoading,
    selectedId,
    setSelectedId,
    selectedStudent,
    isDemo,
    profile,
    profileLoading,
    selectorOptions,
    reloadProfile: () => loadProfile(selectedId),
  };
}

export { DEMO_STUDENT_ID, DEMO_STUDENT_IDS, DEMO_STUDENT_SCORES };
