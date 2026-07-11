import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { fetchOrchestratorRecommendation } from '../chat-mvp/api.js';
import { useDemoMode } from '../../demo/demoMode.jsx';

/**
 * Fetches GET /api/v1/orchestrator/next-action for one course.
 * Same auth/reload pattern as useLearningState — demo mode skips the call.
 */
export function useOrchestratorRecommendation(courseId, { sessionId } = {}) {
  const { user } = useAuth();
  const { demoMode } = useDemoMode();
  const [recommendation, setRecommendation] = useState(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (demoMode || !user?.id || !courseId) {
      setRecommendation(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await fetchOrchestratorRecommendation(courseId, { sessionId });
      setRecommendation(data);
    } catch {
      setRecommendation(null);
    } finally {
      setLoading(false);
    }
  }, [user?.id, courseId, sessionId, demoMode]);

  useEffect(() => { reload(); }, [reload]);

  useEffect(() => {
    const onUpdate = () => { reload(); };
    window.addEventListener('kapsul:learning-updated', onUpdate);
    return () => window.removeEventListener('kapsul:learning-updated', onUpdate);
  }, [reload]);

  return { recommendation, loading, reload };
}
