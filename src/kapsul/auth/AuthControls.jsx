import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { useAuth } from './AuthContext.jsx';

function userInitials(user, fallback = '?') {
  if (user?.full_name) {
    return user.full_name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase();
  }
  return user?.email?.[0]?.toUpperCase() || fallback;
}

export function AuthControls({ variant = 'header', k: kProp, isV2: isV2Prop }) {
  const { version, t } = useKapsul();
  const { user, logout } = useAuth();
  const k = kProp || KAPSUL_THEME[version];
  const isV2 = isV2Prop ?? version === 'v2';

  const handleLogout = async () => {
    await logout();
    window.location.href = '/login';
  };

  const handleLogin = () => {
    window.location.href = '/login';
  };
  const initials = userInitials(user, 'É');

  if (variant === 'sidebar') {
    if (user) {
      return (
        <button
          type="button"
          onClick={handleLogout}
          title={user.email}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', gap: 9,
            padding: '8px 10px', background: 'transparent',
            border: `1px solid ${k.border}`, borderRadius: 8,
            cursor: 'pointer', color: k.textMuted, fontSize: 13,
            fontFamily: 'inherit', textAlign: 'left', marginBottom: 8,
          }}
        >
          <div style={{
            width: 24, height: 24, borderRadius: '50%', background: k.primary,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 700, fontSize: 10, flexShrink: 0,
          }}>{initials}</div>
          <span style={{ flex: 1, fontWeight: 600, color: k.text }}>{t.logout}</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={handleLogin}
        style={{
          width: '100%', padding: '8px 10px', marginBottom: 8,
          background: k.primary, color: '#fff', border: 'none', borderRadius: 8,
          cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 600,
        }}
      >{t.login}</button>
    );
  }

  if (variant === 'compact') {
    if (user) {
      return (
        <button
          type="button"
          onClick={handleLogout}
          title={user.email}
          style={{
            display: 'flex', alignItems: 'center', gap: 7,
            padding: '8px 14px', borderRadius: 6,
            border: '1px solid #E2E8F0', background: '#F8FAFC',
            cursor: 'pointer', color: '#64748B',
            fontFamily: 'inherit', fontSize: 12, fontWeight: 600,
          }}
        >
          <div style={{
            width: 24, height: 24, borderRadius: '50%', background: '#2563EB',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 700, fontSize: 10, flexShrink: 0,
          }}>{initials}</div>
          {t.logout}
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={handleLogin}
        style={{
          padding: '8px 16px', borderRadius: 6, border: 'none',
          background: '#2563EB', color: '#fff',
          cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, fontWeight: 600,
        }}
      >{t.login}</button>
    );
  }

  if (user) {
    return (
      <button
        type="button"
        onClick={handleLogout}
        title={`${t.logout} (${user.email})`}
        style={{
          display: 'flex', alignItems: 'center', gap: 7,
          background: isV2 ? k.surfaceAlt : '#fff',
          border: `1px solid ${k.border}`,
          borderRadius: isV2 ? 4 : 8,
          padding: '4px 10px 4px 4px',
          cursor: 'pointer', color: k.text,
          fontFamily: k.fontUI, fontSize: 12, fontWeight: 600,
        }}
      >
        <div style={{
          width: 26, height: 26, borderRadius: '50%',
          background: isV2 ? k.gradientEnergy : k.primary,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontWeight: 700, fontSize: 11, flexShrink: 0,
        }}>{initials}</div>
        <span style={{ color: k.textMuted }}>{t.logout}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleLogin}
      style={{
        display: 'flex', alignItems: 'center', gap: 6,
        background: k.primary, color: '#fff',
        border: 'none', borderRadius: isV2 ? 4 : 8,
        padding: '6px 14px', cursor: 'pointer',
        fontFamily: k.fontUI, fontSize: 12, fontWeight: 600,
      }}
    >{t.login}</button>
  );
}

export { userInitials };
