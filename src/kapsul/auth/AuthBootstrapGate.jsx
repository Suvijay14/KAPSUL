import { useAuth } from './AuthContext.jsx';

function AuthLoadingScreen() {
  const lang = typeof navigator !== 'undefined'
    ? (navigator.language || '').toLowerCase()
    : '';
  const fr = lang.startsWith('fr');
  return (
    <div style={{
      width: '100%', height: '100%', minHeight: '100vh', display: 'flex',
      flexDirection: 'column', gap: 16,
      alignItems: 'center', justifyContent: 'center',
      background: '#fafafa', fontFamily: '"Inter", system-ui, sans-serif',
    }}>
      <div style={{
        width: 32, height: 32, borderRadius: '50%',
        border: '3px solid #E2E8F0', borderTopColor: '#2563EB',
        animation: 'kapsul-auth-spin 0.8s linear infinite',
      }} />
      <div style={{ fontSize: 14, color: '#64748B', fontWeight: 500 }}>
        {fr ? 'Connexion à Kapsul…' : 'Connecting to Kapsul…'}
      </div>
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
