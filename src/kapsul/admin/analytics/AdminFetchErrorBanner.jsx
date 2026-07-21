import { AdminIcon } from './adminPrimitives.jsx';
import { useAdminTranslation } from '../i18n/useAdminTranslation.js';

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
    message: err?.message || 'Network error',
    isNetworkError: true,
  };
}

export function isAuthFetchError(status) {
  return status === 401 || status === 403;
}

export function isServerFetchError(status) {
  return status === 0 || status >= 500;
}

export function AdminFetchErrorBanner({ error, onRetry }) {
  const { t } = useAdminTranslation();
  if (!error) return null;

  const { status } = error;
  const isAuth = isAuthFetchError(status);
  const title = isAuth ? t('errors.auth.title') : t('errors.server.title');
  const body = isAuth ? t('errors.auth.body') : t('errors.server.body');
  const actionLabel = isAuth ? t('errors.auth.action') : t('errors.server.action');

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
          {title}
        </div>
        <div style={{ fontSize: 13, color: '#6B7280', lineHeight: 1.45, marginBottom: 10 }}>
          {body}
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
          {actionLabel}
        </button>
      </div>
    </div>
  );
}
