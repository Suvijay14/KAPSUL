import { useEffect } from 'react';
import { KMark } from '../primitives.jsx';
import { KapsulIcons as Icons } from '../icons.jsx';
import { useIsMobile } from '../useIsMobile.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { patchProfile } from './onboardingApi.js';

const TIP_STYLES = `
@keyframes tipSlideIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}`;

export function HelperTip({ tipId, text, onDismiss }) {
  const isMobile = useIsMobile();
  const { user, token, profile, setProfile } = useAuth();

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
    const current = profile?.dismissed_tips || [];
    if (current.includes(tipId)) return;
    const nextTips = [...current, tipId];
    setProfile((prev) => ({ ...prev, dismissed_tips: nextTips }));
    const { ok } = await patchProfile(user.id, token, { dismissed_tips: nextTips });
    if (!ok) {
      setProfile((prev) => ({
        ...prev,
        dismissed_tips: (prev?.dismissed_tips || []).filter((id) => id !== tipId),
      }));
    }
  };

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
          title="Dismiss"
          aria-label="Dismiss tip"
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
