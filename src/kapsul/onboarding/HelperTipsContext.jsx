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

  const showTip = useCallback((tipId, text) => {
    if (!onboardingDone) return;
    if (!helperOn) return;
    if (dismissed.includes(tipId)) return;
    setActiveTip((current) => {
      if (current) return current;
      return { tipId, text };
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
          tipId={activeTip.tipId}
          text={activeTip.text}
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
