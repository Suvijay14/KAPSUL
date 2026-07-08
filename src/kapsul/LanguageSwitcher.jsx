import { useKapsul, KAPSUL_THEME } from './shell.jsx';

/** FR/EN segmented control — reads/writes global KapsulProvider language state. */
export function LanguageSwitcher({ compact = false, style }) {
  const { version, lang, setLang } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';

  return (
    <div
      role="group"
      aria-label="Language"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        background: isV2 ? k.surfaceAlt : '#F1F5F9',
        borderRadius: compact ? 6 : (isV2 ? 4 : 6),
        padding: 2,
        fontSize: compact ? 11 : 12,
        fontWeight: 600,
        border: compact ? `1px solid ${k.border}` : 'none',
        flexShrink: 0,
        ...style,
      }}
    >
      {['fr', 'en'].map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          style={{
            padding: compact ? '3px 8px' : '4px 10px',
            background: lang === l ? (isV2 ? k.surface : '#fff') : 'transparent',
            color: lang === l ? k.primary : k.textMuted,
            border: 'none',
            borderRadius: isV2 ? 3 : 4,
            cursor: 'pointer',
            fontFamily: 'inherit',
            fontWeight: 600,
            boxShadow: lang === l && !isV2 ? '0 1px 2px rgba(0,0,0,.06)' : 'none',
            lineHeight: 1.2,
          }}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
