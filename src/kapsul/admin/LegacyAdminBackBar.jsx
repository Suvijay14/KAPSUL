import { ADMIN_ANALYTICS_HOME } from './adminRoutes.js';

export function LegacyAdminBackBar() {
  return (
    <div style={{
      padding: '8px 16px',
      background: '#EFF6FF',
      borderBottom: '1px solid #BFDBFE',
      flexShrink: 0,
    }}
    >
      <a
        href={ADMIN_ANALYTICS_HOME}
        style={{
          fontSize: 13,
          fontWeight: 600,
          color: '#1D4ED8',
          textDecoration: 'none',
        }}
      >
        ← Retour au Centre de pilotage
      </a>
    </div>
  );
}
