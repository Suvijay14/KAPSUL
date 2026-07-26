import { useAdminDemoMode } from './AdminDemoModeContext.jsx';
import { useAdminTranslation } from './i18n/useAdminTranslation.js';

/** Compact DEMO | LIVE pill toggle — same visual style as AdminLanguageSwitcher. */
export function AdminDemoModeToggle({ compact = true }) {
  const { demoMode, setDemoMode } = useAdminDemoMode();
  const { t } = useAdminTranslation();

  const options = [
    { id: 'demo', active: demoMode, dot: '#F97316', label: t('demoMode.toggle.demo') },
    { id: 'live', active: !demoMode, dot: '#22C55E', label: t('demoMode.toggle.live') },
  ];

  return (
    <div
      role="group"
      aria-label={t('demoMode.toggle.ariaLabel')}
      data-tour="demo-toggle"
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
      {options.map(({ id, active, dot, label }) => (
        <button
          key={id}
          type="button"
          onClick={() => setDemoMode(id === 'demo')}
          aria-pressed={active}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: compact ? '3px 8px' : '4px 10px',
            background: active ? '#fff' : 'transparent',
            color: active ? '#1D4ED8' : '#6B7280',
            border: 'none',
            borderRadius: 6,
            cursor: 'pointer',
            fontFamily: 'inherit',
            fontWeight: 600,
            lineHeight: 1.2,
            boxShadow: active ? '0 1px 2px rgba(0,0,0,.06)' : 'none',
          }}
        >
          <span style={{
            width: 6, height: 6, borderRadius: '50%', background: dot, flexShrink: 0,
          }}
          />
          {label}
        </button>
      ))}
    </div>
  );
}
