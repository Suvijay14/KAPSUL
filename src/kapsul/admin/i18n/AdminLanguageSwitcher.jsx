import { useAdminLanguage } from './AdminLanguageProvider.jsx';

/** Compact FR | EN toggle — admin-only; explicit labels (not locale.toUpperCase()). */
export function AdminLanguageSwitcher({ compact = false }) {
  const { lang, setLang } = useAdminLanguage();

  const options = [
    { code: 'fr', label: 'FR' },
    { code: 'en', label: 'EN' },
  ];

  return (
    <div
      role="group"
      aria-label="Language"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        background: '#F1F5F9',
        borderRadius: compact ? 6 : 8,
        padding: 2,
        fontSize: compact ? 11 : 12,
        fontWeight: 600,
        border: '1px solid #E5E7EB',
        flexShrink: 0,
      }}
    >
      {options.map(({ code, label }) => (
        <button
          key={code}
          type="button"
          onClick={() => setLang(code)}
          aria-pressed={lang === code}
          style={{
            padding: compact ? '3px 8px' : '4px 10px',
            background: lang === code ? '#fff' : 'transparent',
            color: lang === code ? '#1D4ED8' : '#6B7280',
            border: 'none',
            borderRadius: 6,
            cursor: 'pointer',
            fontFamily: 'inherit',
            fontWeight: 600,
            lineHeight: 1.2,
            boxShadow: lang === code ? '0 1px 2px rgba(0,0,0,.06)' : 'none',
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
