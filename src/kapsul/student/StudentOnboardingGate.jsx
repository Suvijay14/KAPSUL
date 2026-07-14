import { useState, useEffect } from 'react';
import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { OnboardingFlow, fetchOnboardingStatus } from './OnboardingFlow.jsx';
import { clearOnboardingPending, markOnboardingPending } from './onboardingStorage.js';

function isOnboardingDone(data) {
  return data?.onboarding_completed === true || data?.onboarding_skipped === true;
}

function LoadingSpinner({ k, isV2 }) {
  return (
    <div style={{
      flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: isV2 ? k.bg : '#fafafa',
    }}>
      <div style={{
        width: 32, height: 32, borderRadius: '50%',
        border: '3px solid #E2E8F0', borderTopColor: '#2563EB',
        animation: 'spin 0.8s linear infinite',
      }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

export function StudentOnboardingGate({ children, tourReplayToken = 0 }) {
  const { version, setScreen } = useKapsul();
  const { user, token, loading: authLoading, updateOnboardingFlags } = useAuth();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';

  const [ready, setReady] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [flowPhase, setFlowPhase] = useState(null);
  const [tourOnly, setTourOnly] = useState(false);

  useEffect(() => {
    if (authLoading) {
      setReady(false);
      return;
    }
    if (tourReplayToken > 0) {
      setTourOnly(true);
      setFlowPhase('tour');
      setShowOnboarding(true);
      setReady(true);
      return;
    }
    if (!user?.id || !token) {
      setShowOnboarding(false);
      setReady(true);
      return;
    }

    let cancelled = false;
    setReady(false);

    fetchOnboardingStatus(user.id, token)
      .then((data) => {
        if (cancelled) return;
        if (isOnboardingDone(data)) {
          clearOnboardingPending();
          updateOnboardingFlags({
            completed: data.onboarding_completed === true,
            skipped: data.onboarding_skipped === true,
          });
          setShowOnboarding(false);
        } else {
          markOnboardingPending();
          setShowOnboarding(true);
          setFlowPhase('welcome');
        }
        setReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        setShowOnboarding(false);
        setReady(true);
      });
    return () => { cancelled = true; };
  }, [authLoading, user?.id, token, tourReplayToken, updateOnboardingFlags]);

  const handleTourStepChange = (step) => {
    if (step === 1) setScreen('chat');
    else if (step === 0 || step >= 2) setScreen('dashboard');
  };

  const handleComplete = ({ skipped } = {}) => {
    clearOnboardingPending();
    updateOnboardingFlags({ completed: true, skipped: skipped === true });
    setShowOnboarding(false);
    setFlowPhase(null);
    setTourOnly(false);
  };

  if (!ready) return <LoadingSpinner k={k} isV2={isV2} />;

  if (showOnboarding && flowPhase && flowPhase !== 'tour') {
    return (
      <div style={{
        position: 'fixed', inset: 0, zIndex: 8000,
        display: 'flex', flexDirection: 'column', background: '#fff',
      }}>
        <OnboardingFlow
          studentName={user?.full_name || 'Étudiant'}
          studentId={user?.id}
          authToken={token}
          initialPhase={flowPhase}
          tourOnly={tourOnly}
          k={k}
          isV2={isV2}
          onComplete={handleComplete}
          onEnterTour={() => setFlowPhase('tour')}
          onTourStepChange={handleTourStepChange}
        />
      </div>
    );
  }

  return (
    <>
      {children}
      {showOnboarding && flowPhase === 'tour' && (
        <OnboardingFlow
          studentName={user?.full_name || 'Étudiant'}
          studentId={user?.id}
          authToken={token}
          initialPhase="tour"
          tourOnly
          k={k}
          isV2={isV2}
          onComplete={handleComplete}
          onTourStepChange={handleTourStepChange}
        />
      )}
    </>
  );
}
