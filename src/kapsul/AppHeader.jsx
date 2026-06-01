import { KapsulIcons as Icons } from './icons.jsx';
import { useKapsul, KAPSUL_THEME } from './shell.jsx';

export function AppHeader({ title, subtitle, right, showSearch = true, k: kProp, isV2: isV2Prop }) {
  const { version, lang, setLang } = useKapsul();
  const k = kProp || KAPSUL_THEME[version];
  const isV2 = isV2Prop ?? version === 'v2';

  return (
    <header style={{
      height: k.headerHeight || 52,
      borderBottom: `1px solid ${k.border}`,
      background: k.surface,
      padding: '0 24px',
      display: 'flex', alignItems: 'center', gap: 16,
      flexShrink: 0, fontFamily: k.fontUI, color: k.text,
      position: 'sticky', top: 0, zIndex: 4,
    }}>
      {title ? (
        <div style={{ minWidth: 0 }}>
          <div style={{
            fontSize: isV2 ? 18 : 16, fontWeight: 700, lineHeight: 1.2,
            fontFamily: isV2 ? k.fontDisplay : k.fontUI,
            fontStyle: isV2 ? 'italic' : 'normal',
          }}>{title}</div>
          {subtitle && <div style={{ fontSize: 12, color: k.textMuted, marginTop: 2 }}>{subtitle}</div>}
        </div>
      ) : null}

      {showSearch && (
        <div style={{
          flex: 1, maxWidth: 360, marginLeft: title ? 8 : 0,
          display: 'flex', alignItems: 'center', gap: 8,
          background: isV2 ? k.surfaceAlt : '#f1f5f9',
          border: `1px solid ${k.border}`, borderRadius: isV2 ? 4 : 10,
          padding: '8px 12px',
        }}>
          <Icons.Globe size={16} style={{ color: k.textFaint, opacity: 0.5 }} />
          <span style={{ fontSize: 13, color: k.textFaint }}>Rechercher…</span>
        </div>
      )}

      <div style={{ flex: 1 }} />
      {right}
      <div style={{
        display: 'flex', alignItems: 'center', background: isV2 ? k.surfaceAlt : '#F1F5F9',
        borderRadius: isV2 ? 4 : 6, padding: 2, fontSize: 12, fontWeight: 600,
      }}>
        {['fr', 'en'].map((l) => (
          <button key={l} type="button" onClick={() => setLang(l)} style={{
            padding: '4px 10px',
            background: lang === l ? (isV2 ? k.surface : '#fff') : 'transparent',
            color: lang === l ? k.primary : k.textMuted,
            border: 'none', borderRadius: isV2 ? 3 : 4, cursor: 'pointer',
            fontFamily: 'inherit', fontWeight: 600,
            boxShadow: lang === l && !isV2 ? '0 1px 2px rgba(0,0,0,.06)' : 'none',
          }}>{l.toUpperCase()}</button>
        ))}
      </div>
      <button type="button" style={{
        width: 36, height: 36, borderRadius: isV2 ? 4 : 8,
        border: `1px solid ${k.border}`, background: isV2 ? k.surfaceAlt : '#fff',
        cursor: 'pointer', color: k.text,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}><Icons.Bell size={17} sw={1.7} /></button>
      <div style={{
        width: 32, height: 32, borderRadius: '50%',
        background: isV2 ? k.gradientEnergy : k.primary,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#fff', fontWeight: 700, fontSize: 12,
      }}>É</div>
    </header>
  );
}
