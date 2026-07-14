import { useAuth } from './AuthContext.jsx';

function AuthLoadingScreen() {
  return (
    <div style={{
      width: '100%', height: '100%', minHeight: '100vh', display: 'flex',
      alignItems: 'center', justifyContent: 'center',
      background: '#fafafa',
    }}>
      <div style={{
        width: 32, height: 32, borderRadius: '50%',
        border: '3px solid #E2E8F0', borderTopColor: '#2563EB',
        animation: 'kapsul-auth-spin 0.8s linear infinite',
      }} />
      <style>{`@keyframes kapsul-auth-spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

/**
 * Blocks the app until stored credentials are verified via GET /auth/me.
 * Prevents login/onboarding screens and authenticated fetches from racing startup.
 */
export function AuthBootstrapGate({ children }) {
  const { loading } = useAuth();
  if (loading) return <AuthLoadingScreen />;
  return children;
}

export function isAuthSessionReady(auth) {
  return !auth.loading && !!auth.token && !!auth.user?.id;
}
