import React, { createContext, useCallback, useContext, useState } from 'react';

const STORAGE_KEY = 'kapsul_admin_demo_mode';

const AdminDemoModeContext = createContext({
  demoMode: true,
  setDemoMode: () => {},
});

function readStoredDemoMode() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === null) return true;
    return stored === 'true';
  } catch {
    return true;
  }
}

export function AdminDemoModeProvider({ children }) {
  const [demoMode, setDemoModeState] = useState(readStoredDemoMode);

  const setDemoMode = useCallback((value) => {
    setDemoModeState(value);
    try {
      localStorage.setItem(STORAGE_KEY, String(value));
    } catch {
      /* ignore storage errors */
    }
  }, []);

  return (
    <AdminDemoModeContext.Provider value={{ demoMode, setDemoMode }}>
      {children}
    </AdminDemoModeContext.Provider>
  );
}

export function useAdminDemoMode() {
  return useContext(AdminDemoModeContext);
}
