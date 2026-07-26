import React, { useState } from 'react';
import { AdminIcon } from './design/primitives.jsx';
import { useAdminDemoMode } from './AdminDemoModeContext.jsx';
import { useAdminTranslation } from './i18n/useAdminTranslation.js';

const DISMISS_KEY = 'kapsul_admin_demo_banner_dismissed';

export function AdminDemoBanner() {
  const { demoMode } = useAdminDemoMode();
  const { t } = useAdminTranslation();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === 'true';
    } catch {
      return false;
    }
  });

  if (!demoMode || dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, 'true');
    } catch {
      /* ignore */
    }
  };

  return (
    <div style={{
      height: 28,
      flexShrink: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      padding: '0 28px',
      background: '#FFF7ED',
      borderBottom: '1px solid #FDE68A',
      fontSize: 12,
      color: '#92400E',
      lineHeight: 1.3,
    }}
    >
      <span style={{ flex: 1, textAlign: 'center' }}>{t('demoMode.banner')}</span>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t('common.close')}
        style={{
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          padding: 4,
          display: 'flex',
          alignItems: 'center',
          flexShrink: 0,
        }}
      >
        <AdminIcon name="x" size={14} color="#92400E" />
      </button>
    </div>
  );
}
