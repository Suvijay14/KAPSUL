import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { useKapsul } from '../shell.jsx';
import { fetchWeaknessDisplay, getApiAuthToken } from '../chat-mvp/api.js';
import { useDemoMode } from '../../demo/demoMode.jsx';

/**
 * Fetches GET /api/v1/weakness for one course.
 * Real mode only — demo skips the call (same pattern as orchestrator).
 */
export function useWeaknessEvidence(courseId, { sessionId } = {}) {
  const { user, loading: authLoading } = useAuth();
  const { demoMode } = useDemoMode();
  const { lang } = useKapsul();
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (authLoading || demoMode || !user?.id || !courseId || !getApiAuthToken()) {
      setPayload(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    let settled = false;
    const watchdog = setTimeout(() => {
      if (settled) return;
      // Prevent indefinite "Loading…" if /api/v1/weakness hangs (Subjects bug).
      setPayload(null);
      setLoading(false);
    }, 12_000);
    try {
      const data = await fetchWeaknessDisplay(courseId, { lang });
      if (!settled) setPayload(data);
    } catch {
      if (!settled) setPayload(null);
    } finally {
      settled = true;
      clearTimeout(watchdog);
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

  const concepts = payload?.source === 'computed' ? (payload.concepts || []) : [];

  return { payload, concepts, loading, reload };
}
