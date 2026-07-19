import { useTranslation } from 'react-i18next';
import { KapsulIcons as Icons } from '../icons.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { dismissTipForUser } from '../onboarding/onboardingApi.js';

const GUIDE_TIP_ID = 'hub_first_run_guide';

/**
 * Prominent first-action card for brand-new students on an empty Hub.
 * Independent of helper mode; dismissal uses dismissed_tips like helper tips.
 */
export function HubFirstRunGuide({ visible, k, isV2, onOpenChat, onOpenSubjects }) {
  const { t } = useTranslation('hub');
  const { t: tc } = useTranslation('common');
  const { user, token, profile, setProfile } = useAuth();

  if (!visible) return null;
  if ((profile?.dismissed_tips || []).includes(GUIDE_TIP_ID)) return null;

  const handleDismiss = () => {
    if (!user?.id || !token) return;
    dismissTipForUser(user.id, token, profile, setProfile, GUIDE_TIP_ID);
  };

  return (
    <div
      data-testid="hub-first-run-guide"
      style={{
        padding: '16px 18px',
        borderRadius: 16,
        background: isV2 ? k.surfaceAlt : 'linear-gradient(135deg, #EFF6FF 0%, #F0FDF4 100%)',
        border: `1px solid ${isV2 ? k.border : '#BFDBFE'}`,
        position: 'relative',
      }}
    >
      <button
        type="button"
        onClick={handleDismiss}
        aria-label={tc('helperTip.dismiss')}
        title={tc('helperTip.dismiss')}
        style={{
          position: 'absolute', top: 10, right: 10,
          width: 28, height: 28, borderRadius: 8,
          border: 'none', background: 'rgba(255,255,255,0.7)',
          color: k.textMuted, cursor: 'pointer',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        }}
      >
        <Icons.X size={14} />
      </button>
      <div style={{
        fontSize: 16, fontWeight: 800, color: k.text, marginBottom: 12, paddingRight: 28,
      }}
      >
        {t('firstRunGuide.headline')}
      </div>
      <ol style={{
        margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 10,
        fontSize: 13, color: k.textMuted, lineHeight: 1.5,
      }}
      >
        <li>
          <span>{t('firstRunGuide.step1')}</span>
          <div style={{ marginTop: 8 }}>
            <button
              type="button"
              onClick={onOpenChat}
              style={{
                padding: '8px 14px', borderRadius: 10, border: 'none',
                background: k.primary || '#2563EB', color: '#fff',
                fontWeight: 700, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              {t('firstRunGuide.openChat')}
            </button>
          </div>
        </li>
        <li>
          <span>{t('firstRunGuide.step2')}</span>
          <div style={{ marginTop: 6 }}>
            <button
              type="button"
              onClick={onOpenSubjects}
              style={{
                padding: 0, border: 'none', background: 'none',
                color: k.primary || '#2563EB', fontWeight: 700, fontSize: 13,
                cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'underline',
              }}
            >
              {t('firstRunGuide.viewSubjects')}
            </button>
          </div>
        </li>
      </ol>
    </div>
  );
}
