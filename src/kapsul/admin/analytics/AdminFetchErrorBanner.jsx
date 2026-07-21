import { AdminIcon } from './adminPrimitives.jsx';

export function normalizeFetchError(err) {
  if (err && typeof err.status === 'number') {
    return {
      status: err.status,
      message: err.message || 'Request failed',
      isNetworkError: Boolean(err.isNetworkError),
    };
  }
  return {
    status: 0,
    message: err?.message || 'Erreur réseau',
    isNetworkError: true,
  };
}

export function isAuthFetchError(status) {
  return status === 401 || status === 403;
}

export function isServerFetchError(status) {
  return status === 0 || status >= 500;
}

function bannerCopy(status) {
  if (isAuthFetchError(status)) {
    return {
      title: 'Session expirée — reconnectez-vous',
      body: 'Votre session administrateur n\'est plus valide. Reconnectez-vous pour afficher les données.',
      actionLabel: 'Se reconnecter',
      tone: 'auth',
    };
  }
  return {
    title: 'Erreur serveur — réessayez dans un instant.',
    body: 'Les indicateurs n\'ont pas pu être chargés. Vérifiez votre connexion ou réessayez dans quelques secondes.',
    actionLabel: 'Réessayer',
    tone: 'server',
  };
}

export function AdminFetchErrorBanner({ error, onRetry }) {
  if (!error) return null;

  const { status } = error;
  const copy = bannerCopy(status);
  const isAuth = copy.tone === 'auth';

  const handleAction = () => {
    if (isAuth) {
      localStorage.removeItem('kapsul_token');
      window.location.href = '/admin';
      return;
    }
    onRetry?.();
  };

  return (
    <div
      role="alert"
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 12,
        padding: '14px 16px',
        borderRadius: 12,
        border: `1px solid ${isAuth ? '#FDE68A' : '#FECACA'}`,
        background: isAuth ? '#FFFBEB' : '#FEF2F2',
        marginBottom: 14,
      }}
    >
      <div style={{
        width: 32,
        height: 32,
        borderRadius: 9,
        background: isAuth ? '#FEF3C7' : '#FEE2E2',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
      >
        <AdminIcon
          name={isAuth ? 'lock' : 'alert-circle'}
          size={16}
          color={isAuth ? '#B45309' : '#DC2626'}
        />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 14, color: '#111827', marginBottom: 4 }}>
          {copy.title}
        </div>
        <div style={{ fontSize: 13, color: '#6B7280', lineHeight: 1.45, marginBottom: 10 }}>
          {copy.body}
        </div>
        <button
          type="button"
          onClick={handleAction}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '7px 12px',
            borderRadius: 8,
            border: 'none',
            background: isAuth ? '#B45309' : '#DC2626',
            color: '#fff',
            fontWeight: 600,
            fontSize: 12,
            fontFamily: 'inherit',
            cursor: 'pointer',
          }}
        >
          {copy.actionLabel}
        </button>
      </div>
    </div>
  );
}
