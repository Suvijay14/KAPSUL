import { useEffect, useState } from 'react';
import { buildApiUrl } from '../api-base.js';
import { getAuthHeaders } from './api.js';

const MODE_ID_TO_CHAT = {
  explain: 'explication',
  socratic: 'socratique',
  practice: 'entrainement',
  check: 'verification',
  recall: 'revision',
};

const CHAT_TO_MODE_ID = Object.fromEntries(
  Object.entries(MODE_ID_TO_CHAT).map(([k, v]) => [v, k]),
);

export function useActiveModeRules(courseId) {
  const [rulesState, setRulesState] = useState({
    rules: [],
    blocked_modes: [],
    limited_modes: {},
    boosted_modes: [],
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (courseId) params.set('course_id', courseId);
        const url = buildApiUrl(`/api/v1/student/active-rules?${params}`);
        const res = await fetch(url, { headers: getAuthHeaders() });
        if (!res.ok) throw new Error('rules fetch failed');
        const data = await res.json();
        if (!cancelled) setRulesState(data);
      } catch {
        if (!cancelled) {
          setRulesState({
            rules: [],
            blocked_modes: [],
            limited_modes: {},
            boosted_modes: [],
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    const timer = setInterval(load, 60000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [courseId]);

  const blockedModeIds = (rulesState.blocked_modes || [])
    .map((m) => CHAT_TO_MODE_ID[m] || m)
    .filter(Boolean);

  const boostedModeIds = (rulesState.boosted_modes || [])
    .map((m) => CHAT_TO_MODE_ID[m] || m)
    .filter(Boolean);

  const limitedBadges = {};
  Object.entries(rulesState.limited_modes || {}).forEach(([ruleKey, spec]) => {
    const modeId = CHAT_TO_MODE_ID[ruleKey] || ruleKey;
    if (modeId && spec) {
      limitedBadges[modeId] = `${spec.remaining ?? 0}/${spec.quota ?? 0}`;
    }
  });

  const hasActiveRules = (rulesState.rules || []).length > 0;

  return {
    loading,
    hasActiveRules,
    rules: rulesState.rules || [],
    blockedModeIds,
    boostedModeIds,
    limitedBadges,
    primaryRule: (rulesState.rules || [])[0] || null,
  };
}

export { MODE_ID_TO_CHAT, CHAT_TO_MODE_ID };
