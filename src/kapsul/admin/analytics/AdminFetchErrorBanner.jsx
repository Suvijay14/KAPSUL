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

export function isServerFetchError(status) {
  return status === 0 || status >= 500;
}

export function AdminFetchErrorBanner({ error, onRetry }) {
  const { t } = useAdminTranslation();
  if (!error) return null;

  const { status } = error;
  const isServer = isServerFetchError(status);
  const title = isServer ? t('errors.server.title') : t('errors.panel.title');
  const body = isServer ? t('errors.server.body') : t('errors.panel.body');
  const actionLabel = isServer ? t('errors.server.action') : t('errors.panel.action');

  return (
    <div
      role="alert"
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 12,
        padding: '14px 16px',
        borderRadius: 12,
        border: `1px solid ${isServer ? '#FECACA' : '#E5E7EB'}`,
        background: isServer ? '#FEF2F2' : '#F8FAFC',
        marginBottom: 14,
      }}
    >
      <div style={{
        width: 32,
        height: 32,
        borderRadius: 9,
        background: isServer ? '#FEE2E2' : '#E2E8F0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
      >
        <AdminIcon
          name="alert-circle"
          size={16}
          color={isServer ? '#DC2626' : '#64748B'}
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
          onClick={() => onRetry?.()}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '7px 12px',
            borderRadius: 8,
            border: 'none',
            background: isServer ? '#DC2626' : '#475569',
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
