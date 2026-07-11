import { useDemoMode } from './demoMode.jsx';

export function DemoModeToggle({ k, isV2, compact = false }) {
  const { demoMode, toggleDemoMode, showDemoToggle } = useDemoMode();
  if (!showDemoToggle) return null;

  const dotColor = demoMode ? (k?.success || '#16A34A') : (k?.textFaint || '#94A3B8');

  return (
    <button
      type="button"
      onClick={toggleDemoMode}
      title={demoMode ? 'Demo mode ON — showing pitch data' : 'Demo mode OFF — real student data'}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: compact ? '4px 8px' : '5px 10px',
        borderRadius: isV2 ? 4 : 999,
        border: `1px solid ${demoMode ? (k?.success || '#86EFAC') : (k?.border || '#E2E8F0')}`,
        background: demoMode ? (k?.primarySoft || '#F0FDF4') : (isV2 ? k?.surfaceAlt : '#F8FAFC'),
        color: demoMode ? (k?.success || '#15803D') : (k?.textMuted || '#64748B'),
        fontSize: 11,
        fontWeight: 700,
        cursor: 'pointer',
        fontFamily: 'inherit',
        letterSpacing: '0.02em',
        flexShrink: 0,
      }}
    >
      <span style={{
        width: 6,
        height: 6,
        borderRadius: '50%',
        background: dotColor,
        flexShrink: 0,
      }} />
      Demo{demoMode ? ' ON' : ''}
    </button>
  );
}
