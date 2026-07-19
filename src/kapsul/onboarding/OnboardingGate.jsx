import { useAuth } from '../auth/AuthContext.jsx';
import { isOnboardingComplete } from './onboardingApi.js';
import { OnboardingOverlay } from './OnboardingOverlay.jsx';

/**
 * Renders app children with optional onboarding overlay above blurred shell.
 * Profile fetch in AuthContext is the source of truth — no localStorage gate.
 */
export function OnboardingGate({ children }) {
  const { user, profile, profileLoading } = useAuth();

  if (user?.id && profileLoading) {
    return (
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        minHeight: 0,
      }}
      >
        <div style={{
          width: 32, height: 32, borderRadius: '50%',
          border: '3px solid #E2E8F0', borderTopColor: '#2563EB',
          animation: 'kapsul-auth-spin 0.8s linear infinite',
        }} />
      </div>
    );
  }

  const showOnboarding = user?.id && profile && !isOnboardingComplete(profile);

  return (
    <>
      <div style={{
        flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0,
        filter: showOnboarding ? 'blur(4px)' : 'none',
        pointerEvents: showOnboarding ? 'none' : 'auto',
        userSelect: showOnboarding ? 'none' : 'auto',
      }}
      >
        {children}
      </div>
      {showOnboarding && <OnboardingOverlay />}
    </>
  );
}
