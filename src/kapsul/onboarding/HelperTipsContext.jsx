import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';
import { HelperTip } from './HelperTip.jsx';
import { isOnboardingComplete } from './onboardingApi.js';

const HelperTipsContext = createContext(null);

export function HelperTipsProvider({ children }) {
  const { profile } = useAuth();
  const [activeTip, setActiveTip] = useState(null);

  const helperOn = profile?.helper_mode_enabled !== false;
  const dismissed = profile?.dismissed_tips || [];
  const onboardingDone = isOnboardingComplete(profile);

  const showTip = useCallback((tipId) => {
    const dev = import.meta.env.DEV;
    if (!onboardingDone) {
      if (dev) console.debug(`[helperTip] suppressed: ${tipId} — onboarding not done`);
      return;
    }
    if (!helperOn) {
      if (dev) console.debug(`[helperTip] suppressed: ${tipId} — helper mode off`);
      return;
    }
    if (dismissed.includes(tipId)) {
      if (dev) console.debug(`[helperTip] suppressed: ${tipId} — already dismissed`);
      return;
    }
    if (dev) console.debug(`[helperTip] shown: ${tipId}`);
    setActiveTip((current) => {
      if (current) return current;
      return tipId;
    });
  }, [onboardingDone, helperOn, dismissed]);

  const dismissTip = useCallback(() => {
    setActiveTip(null);
  }, []);

  const value = useMemo(() => ({ activeTip, showTip, dismissTip }), [activeTip, showTip, dismissTip]);

  return (
    <HelperTipsContext.Provider value={value}>
      {children}
      {activeTip && (
        <HelperTip
          tipId={activeTip}
          onDismiss={dismissTip}
        />
      )}
    </HelperTipsContext.Provider>
  );
}

export function useHelperTips() {
  const ctx = useContext(HelperTipsContext);
  if (!ctx) {
    return { activeTip: null, showTip: () => {}, dismissTip: () => {} };
  }
  return ctx;
}
