import { KMark } from '../primitives.jsx';
import { KapsulIcons as Icons } from '../icons.jsx';
import { GRADIENT_ENERGY } from '../primitives.jsx';
import { DemoModeToggle } from '../../demo/DemoModeToggle.jsx';
import { KAPSUL_THEME } from '../shell.jsx';

export function StudentChatHeader({ title, fr = true }) {
  const k = KAPSUL_THEME.v1;
  return (
    <header style={{
      height: 52,
      padding: '0 24px',
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      borderBottom: '1px solid #E5E7EB',
      background: 'rgba(255,255,255,.9)',
      backdropFilter: 'blur(10px)',
      flexShrink: 0,
    }}>
      <KMark size={26} />
      <h2 style={{
        margin: 0,
        fontWeight: 700,
        fontSize: 16,
        letterSpacing: '-0.01em',
        background: GRADIENT_ENERGY,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
      }}>
        {title}
      </h2>
      <div style={{ flex: 1 }} />
      <DemoModeToggle k={k} isV2={false} compact />
      <div style={{ position: 'relative' }}>
        <input
          placeholder={fr ? 'Chercher partout…' : 'Search everywhere…'}
          style={{
            padding: '7px 14px 7px 34px',
            borderRadius: 9,
            border: '1px solid #E5E7EB',
            fontFamily: 'inherit',
            fontSize: 13,
            width: 240,
            background: '#F8FAFC',
            outline: 'none',
            color: '#374151',
          }}
        />
        <span style={{ position: 'absolute', left: 11, top: 8, color: '#9CA3AF' }}>
          <Icons.Globe size={15} />
        </span>
      </div>
      <button type="button" title={fr ? 'Notifications' : 'Notifications'} style={{
        width: 32, height: 32, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        background: 'transparent', border: 'none', borderRadius: 8, cursor: 'pointer', color: '#6B7280',
      }}>
        <Icons.Bell size={18} />
      </button>
      <div style={{
        width: 30,
        height: 30,
        borderRadius: '50%',
        background: '#CBD5E1',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#fff',
        fontWeight: 700,
        fontSize: 11,
        cursor: 'pointer',
      }}>
        CD
      </div>
    </header>
  );
}
