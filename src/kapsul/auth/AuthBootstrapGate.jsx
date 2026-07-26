import { useEffect, useState } from 'react';
import { useAuth } from './AuthContext.jsx';

function AuthLoadingScreen({ message, showRetry = false }) {
  const lang = typeof navigator !== 'undefined'
    ? (navigator.language || '').toLowerCase()
    : '';
  const fr = lang.startsWith('fr');
  const defaultMessage = fr ? 'Connexion à Kapsul…' : 'Connecting to Kapsul…';
  return (
    <div style={{
      width: '100%', height: '100%', minHeight: '100vh', display: 'flex',
      flexDirection: 'column', gap: 16,
      alignItems: 'center', justifyContent: 'center',
      background: '#fafafa', fontFamily: '"Inter", system-ui, sans-serif',
      padding: '0 24px',
    }}
    >
      <div style={{
        width: 32, height: 32, borderRadius: '50%',
        border: '3px solid #E2E8F0', borderTopColor: '#2563EB',
        animation: 'kapsul-auth-spin 0.8s linear infinite',
      }} />
      <div style={{ fontSize: 14, color: '#64748B', fontWeight: 500, textAlign: 'center', maxWidth: 360 }}>
        {message || defaultMessage}
      </div>
      {showRetry && (
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            padding: '10px 20px', background: '#2563EB', color: '#fff',
            border: 'none', borderRadius: 10, cursor: 'pointer',
            fontWeight: 600, fontSize: 14, fontFamily: 'inherit',
          }}
        >
          {fr ? 'Réessayer' : 'Retry'}
        </button>
      )}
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
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), 10000);
    return () => clearTimeout(timer);
  }, []);

  if (loading && !timedOut) return <AuthLoadingScreen />;
  if (loading && timedOut) {
    const lang = typeof navigator !== 'undefined'
      ? (navigator.language || '').toLowerCase()
      : '';
    const fr = lang.startsWith('fr');
    const slowMessage = fr
      ? 'Le serveur met plus de temps que prévu. Vous pouvez patienter ou actualiser la page.'
      : 'Server is taking longer than usual. You can wait or try refreshing the page.';
    return <AuthLoadingScreen message={slowMessage} showRetry />;
  }
  return children;
}

export function isAuthSessionReady(auth) {
  return !auth.loading && !!auth.token && !!auth.user?.id;
}
