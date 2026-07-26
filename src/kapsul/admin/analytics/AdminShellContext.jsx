import {
  createContext, useCallback, useContext, useMemo, useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { viewToPath, VIEW_PATHS } from '../adminRoutes.js';

const AdminShellContext = createContext(null);

export function AdminShellProvider({ children }) {
  const navigate = useNavigate();
  const [period, setPeriod] = useState('week');
  const [selectedClass, setSelectedClass] = useState('all');
  const [openRuleModal, setOpenRuleModal] = useState(false);
  const [ruleTemplateKey, setRuleTemplateKey] = useState(null);
  const [rulesRefreshKey, setRulesRefreshKey] = useState(0);

  const openRule = useCallback((templateKey = null) => {
    setRuleTemplateKey(templateKey);
    setOpenRuleModal(true);
  }, []);
  const closeRule = useCallback(() => {
    setOpenRuleModal(false);
    setRuleTemplateKey(null);
  }, []);
  const refreshRules = useCallback(() => setRulesRefreshKey((k) => k + 1), []);

  const goToView = useCallback((viewId) => {
    navigate(viewToPath(viewId));
  }, [navigate]);

  const value = useMemo(() => ({
    period,
    setPeriod,
    selectedClass,
    setSelectedClass,
    ruleModalOpen: openRuleModal,
    ruleTemplateKey,
    rulesRefreshKey,
    refreshRules,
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
    ruleTemplateKey,
    rulesRefreshKey,
    refreshRules,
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
