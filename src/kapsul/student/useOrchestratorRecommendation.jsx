import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { fetchOrchestratorRecommendation } from '../chat-mvp/api.js';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { useKapsul } from '../shell.jsx';

/**
 * Fetches GET /api/v1/orchestrator/next-action for one course.
 * Same auth/reload pattern as useLearningState — demo mode skips the call.
 */
export function useOrchestratorRecommendation(courseId, { sessionId } = {}) {
  const { user, loading: authLoading } = useAuth();
  const { demoMode } = useDemoMode();
  const { lang } = useKapsul();
  const [recommendation, setRecommendation] = useState(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (authLoading || demoMode || !user?.id || !courseId) {
      setRecommendation(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await fetchOrchestratorRecommendation(courseId, { sessionId, lang });
      setRecommendation(data);
    } catch {
      setRecommendation(null);
    } finally {
      setLoading(false);
    }
  }, [authLoading, user?.id, courseId, sessionId, demoMode, lang]);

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

  return { recommendation, loading, reload };
}
