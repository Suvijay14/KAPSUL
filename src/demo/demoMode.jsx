import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'kapsul-demo-mode';

export function isDemoToggleVisible() {
  if (import.meta.env.DEV) return true;
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).has('demo');
}

function readInitialDemoMode() {
  if (typeof window === 'undefined') return false;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'true') return true;
    if (stored === 'false') return false;
  } catch {
    /* private mode */
  }
  const params = new URLSearchParams(window.location.search);
  if (params.get('demo') === '0') return false;
  if (params.has('demo') && params.get('demo') !== '0') return true;
  return true;
}

const DemoModeCtx = createContext(null);

export function DemoModeProvider({ children }) {
  const [demoMode, setDemoMode] = useState(readInitialDemoMode);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, demoMode ? 'true' : 'false');
    } catch {
      /* ignore */
    }
  }, [demoMode]);

  const toggleDemoMode = useCallback(() => {
    setDemoMode((on) => !on);
  }, []);

  const value = useMemo(() => ({
    demoMode,
    toggleDemoMode,
    showDemoToggle: isDemoToggleVisible(),
  }), [demoMode, toggleDemoMode]);

  return (
    <DemoModeCtx.Provider value={value}>{children}</DemoModeCtx.Provider>
  );
}

export function useDemoMode() {
  const ctx = useContext(DemoModeCtx);
  if (!ctx) {
    return { demoMode: false, toggleDemoMode: () => {}, showDemoToggle: false };
  }
  return ctx;
}
