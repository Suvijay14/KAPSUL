import { useKapsul, KAPSUL_THEME } from '../shell.jsx';
import { GRADIENT_ENERGY } from '../primitives.jsx';
import { useAuth } from '../auth/AuthContext.jsx';

/** Top bar matching design kit (gradient title + avatar) */
export function ProfessorHeader({ title }) {
  const { version } = useKapsul();
  const { user } = useAuth();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';

  const initials = user?.full_name
    ? user.full_name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : 'JL';

  return (
    <header style={{
      height: 56, padding: '0 24px', display: 'flex', alignItems: 'center', gap: 16,
      borderBottom: `1px solid ${k.border}`,
      background: isV2 ? k.surface : 'rgba(255,255,255,0.85)',
      backdropFilter: isV2 ? 'none' : 'blur(8px)',
      flexShrink: 0, fontFamily: k.fontUI,
    }}>
      <h2 style={{
        margin: 0, fontWeight: 700, fontSize: 18, lineHeight: 1.2,
        background: isV2 ? 'none' : GRADIENT_ENERGY,
        WebkitBackgroundClip: isV2 ? 'unset' : 'text',
        backgroundClip: isV2 ? 'unset' : 'text',
        color: isV2 ? k.text : 'transparent',
      }}>
        {title}
      </h2>
      <div style={{ flex: 1 }} />
      <div style={{
        width: 32, height: 32, borderRadius: '50%',
        background: isV2 ? k.gradientEnergy : '#a855f7',
        color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontWeight: 700, fontSize: 12,
      }}>
        {initials}
      </div>
    </header>
  );
}
