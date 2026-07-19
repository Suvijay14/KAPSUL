import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { KMark } from '../primitives.jsx';
import { KapsulIcons as Icons } from '../icons.jsx';
import { useIsMobile } from '../useIsMobile.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { dismissTipForUser } from './onboardingApi.js';

const TIP_STYLES = `
@keyframes tipSlideIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}`;

export const TIP_KEYS = {
  tip_chat_first_open: 'helperTip.chatFirstOpen',
  tip_practice_mode: 'helperTip.practiceMode',
  tip_mini_check: 'helperTip.miniCheck',
  tip_editor_diagram: 'helperTip.editorDiagram',
  tip_calendar_open: 'helperTip.calendarOpen',
  tip_live_data_toggle: 'helperTip.liveDataToggle',
  tip_learning_path_stepper: 'helperTip.learningPathStepper',
  tip_hub_first_visit: 'helperTip.hubFirstVisit',
  tip_subjects_first_visit: 'helperTip.subjectsFirstVisit',
};

export function HelperTip({ tipId, onDismiss }) {
  const { t } = useTranslation('common');
  const isMobile = useIsMobile();
  const { user, token, profile, setProfile } = useAuth();
  const text = t(TIP_KEYS[tipId] || tipId);

  useEffect(() => {
    if (!document.getElementById('helper-tip-styles')) {
      const style = document.createElement('style');
      style.id = 'helper-tip-styles';
      style.textContent = TIP_STYLES;
      document.head.appendChild(style);
    }
  }, []);

  const handleDismiss = async () => {
    onDismiss?.();
    if (!user?.id || !token) return;
    await dismissTipForUser(user.id, token, profile, setProfile, tipId);
  };

  const dismissLabel = t('helperTip.dismiss');

  return (
    <div
      role="status"
      data-tip-id={tipId}
      style={{
        position: 'fixed',
        right: 20,
        bottom: isMobile ? 80 : 20,
        width: 280,
        maxWidth: 'calc(100vw - 32px)',
        background: '#fff',
        border: '1px solid #F1F5F9',
        borderLeft: '3px solid #2563EB',
        borderRadius: '0 12px 12px 0',
        padding: '12px 14px',
        boxShadow: '0 4px 16px rgba(15,23,42,0.10)',
        animation: 'tipSlideIn 200ms cubic-bezier(0.4, 0, 0.2, 1)',
        zIndex: 9000,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <KMark size={20} />
        <button
          type="button"
          onClick={handleDismiss}
          title={dismissLabel}
          aria-label={dismissLabel}
          style={{
            width: 28, height: 28, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            background: 'transparent', color: '#94A3B8', border: 'none', borderRadius: 8,
            cursor: 'pointer', transition: 'all 200ms',
          }}
        >
          <Icons.X size={16} />
        </button>
      </div>
      <p style={{
        fontSize: 13, color: '#374151', lineHeight: 1.5, margin: '8px 0 0',
      }}
      >
        {text}
      </p>
    </div>
  );
}
