import {
  createContext, useCallback, useContext, useEffect, useMemo, useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { viewToPath, VIEW_PATHS } from '../adminRoutes.js';
import { fetchAdminClasses } from './admin-api.js';
import { fetchNotificationsCount } from '../analytics-api.js';

const AdminShellContext = createContext(null);

const ALL_CLASSES_LABEL = 'Toutes les classes';

function normalizeClassOptions(payload) {
  const raw = payload?.items ?? payload?.classes ?? payload ?? [];
  const list = Array.isArray(raw) ? raw : [];
  const names = list
    .map((item) => {
      if (typeof item === 'string') return item;
      return item?.name || item?.label || item?.title || item?.id || null;
    })
    .filter(Boolean);
  return [ALL_CLASSES_LABEL, ...names];
}

export function AdminShellProvider({ children }) {
  const navigate = useNavigate();
  const [period, setPeriod] = useState('Cette semaine');
  const [selectedClass, setSelectedClass] = useState(ALL_CLASSES_LABEL);
  const [classOptions, setClassOptions] = useState([ALL_CLASSES_LABEL]);
  const [searchQuery, setSearchQuery] = useState('');
  const [notificationCount, setNotificationCount] = useState(0);
  const [openRuleModal, setOpenRuleModal] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadClasses() {
      try {
        const data = await fetchAdminClasses();
        if (cancelled) return;
        const options = normalizeClassOptions(data);
        setClassOptions(options);
        setSelectedClass((prev) => (options.includes(prev) ? prev : ALL_CLASSES_LABEL));
      } catch {
        if (!cancelled) setClassOptions([ALL_CLASSES_LABEL]);
      }
    }

    loadClasses();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadNotifications() {
      try {
        const data = await fetchNotificationsCount();
        if (cancelled) return;
        setNotificationCount(typeof data?.count === 'number' ? data.count : 0);
      } catch {
        if (!cancelled) setNotificationCount(0);
      }
    }

    loadNotifications();
    return () => { cancelled = true; };
  }, []);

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
    classOptions,
    searchQuery,
    setSearchQuery,
    notificationCount,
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
    classOptions,
    searchQuery,
    notificationCount,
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
