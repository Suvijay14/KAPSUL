import {
  createContext, useCallback, useContext, useMemo, useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { viewToPath, VIEW_PATHS } from '../adminRoutes.js';

const AdminShellContext = createContext(null);

export function AdminShellProvider({ children }) {
  const navigate = useNavigate();
  const [period, setPeriod] = useState('Cette semaine');
  const [selectedClass, setSelectedClass] = useState('Toutes les classes');
  const [openRuleModal, setOpenRuleModal] = useState(false);

  const openRule = useCallback(() => setOpenRuleModal(true), []);
  const closeRule = useCallback(() => setOpenRuleModal(false), []);

  const goToView = useCallback((viewId) => {
    navigate(viewToPath(viewId));
  }, [navigate]);

  const value = useMemo(() => ({
    period,
    setPeriod,
    selectedClass,
    setSelectedClass,
    ruleModalOpen: openRuleModal,
    setOpenRuleModal,
    openRule,
    closeRule,
    openRuleModal: openRule,
    closeRuleModal: closeRule,
    goToView,
    viewPaths: VIEW_PATHS,
  }), [
    period,
    selectedClass,
    openRuleModal,
    openRule,
    closeRule,
    goToView,
  ]);

  return (
    <AdminShellContext.Provider value={value}>
      {children}
    </AdminShellContext.Provider>
  );
}

export function useAdminShell() {
  const ctx = useContext(AdminShellContext);
  if (!ctx) {
    throw new Error('useAdminShell must be used within AdminShellProvider');
  }
  return ctx;
}
