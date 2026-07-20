import { useState } from 'react';
import { pedagoStatusLabel, pedagoStatusStyle } from '../../analytics/pedagoStatus.js';

export const ICON_PATHS = {
  home: 'M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2zM9 22V12h6v10',
  users: 'M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75',
  target: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 16a4 4 0 100-8 4 4 0 000 8zM12 13a1 1 0 100-2 1 1 0 000 2z',
  settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z',
  search: 'M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z',
  bell: 'M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0',
  'chevron-down': 'M6 9l6 6 6-6',
  calendar: 'M3 4h18v16H3zM16 2v4M8 2v4M3 10h18',
  'graduation-cap': 'M22 10v6M2 10l10-5 10 5-10 5-10-5zM6 12v5c3 3 9 3 12 0v-5',
  download: 'M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3',
  plus: 'M12 5v14M5 12h14',
  check: 'M20 6L9 17l-5-5',
  eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 9a3 3 0 100 6 3 3 0 000-6z',
  x: 'M18 6L6 18M6 6l12 12',
  'arrow-right': 'M5 12h14M12 5l7 7-7 7',
  activity: 'M22 12h-4l-3 9L9 3l-3 9H2',
  flag: 'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7',
  layers: 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  clock: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 6v6l4 2',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  scale: 'M12 3v18M5 8l-3 6a3 3 0 006 0zM19 8l-3 6a3 3 0 006 0zM5 8h14M9 21h6',
  lightbulb: 'M9 18h6M10 22h4M12 2a7 7 0 00-7 7c0 2.38 1.19 4.47 3 5.74V17a1 1 0 001 1h6a1 1 0 001-1v-2.26c1.81-1.27 3-3.36 3-5.74a7 7 0 00-7-7z',
  'message-square': 'M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z',
  edit: 'M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z',
};

export function AdminIcon({ name, size = 16, color = 'currentColor', strokeWidth = 1.8 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
      aria-hidden
    >
      <path d={ICON_PATHS[name] || ''} />
    </svg>
  );
}

export function AdminBadge({ children, color = '#2563EB', bg = '#EFF6FF', border = '#BFDBFE', dot = false }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '3px 8px', borderRadius: 9999, fontSize: 11, fontWeight: 600,
      color, background: bg, border: `1px solid ${border}`, whiteSpace: 'nowrap',
    }}
    >
      {dot && <span style={{ width: 5, height: 5, borderRadius: '50%', background: color, flexShrink: 0 }} />}
      {children}
    </span>
  );
}

export function AdminCard({ children, style = {}, padding = 20, hover = false }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onMouseEnter={() => hover && setHovered(true)}
      onMouseLeave={() => hover && setHovered(false)}
      style={{
        background: '#FFFFFF',
        border: '1px solid #E5E7EB',
        borderRadius: 16,
        padding,
        boxShadow: hovered
          ? '0 8px 30px rgba(15,23,42,.09)'
          : '0 2px 8px rgba(15,23,42,.05)',
        transition: 'box-shadow 200ms',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function SectionHeader({ title, subtitle, action }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
      <div>
        <div style={{ fontWeight: 700, fontSize: 16, color: '#111827', letterSpacing: '-0.01em' }}>{title}</div>
        {subtitle && <div style={{ fontSize: 13, color: '#6B7280', marginTop: 2 }}>{subtitle}</div>}
      </div>
      {action}
    </div>
  );
}

export function PrimaryBtn({ children, onClick, icon, small = false, disabled = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        background: disabled ? '#94A3B8' : '#1D4ED8',
        color: '#fff', border: 'none',
        padding: small ? '7px 12px' : '10px 18px',
        borderRadius: small ? 9 : 11,
        fontWeight: 600, fontSize: small ? 12 : 13,
        fontFamily: 'inherit', cursor: disabled ? 'default' : 'pointer',
        boxShadow: disabled ? 'none' : '0 4px 12px rgba(29,78,216,.25)',
        opacity: disabled ? 0.7 : 1,
      }}
    >
      {icon && <AdminIcon name={icon} size={small ? 13 : 15} color="#fff" />}
      {children}
    </button>
  );
}

export function GhostBtn({ children, onClick, icon, small = false, disabled = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        background: '#fff', color: disabled ? '#94A3B8' : '#374151',
        border: '1px solid #E5E7EB',
        padding: small ? '6px 11px' : '9px 16px',
        borderRadius: small ? 9 : 11,
        fontWeight: 500, fontSize: small ? 12 : 13,
        fontFamily: 'inherit', cursor: disabled ? 'default' : 'pointer',
        opacity: disabled ? 0.7 : 1,
      }}
    >
      {icon && <AdminIcon name={icon} size={small ? 13 : 15} color="currentColor" />}
      {children}
    </button>
  );
}

/** Doc 2 §6.4 — accepts API key or French label. */
export function PedagoStatusBadge({ status }) {
  const style = pedagoStatusStyle(status);
  const label = pedagoStatusLabel(status);
  return (
    <AdminBadge color={style.color} bg={style.bg} border={style.border} dot>
      {label}
    </AdminBadge>
  );
}

export function EmptyState({ message, action }) {
  return (
    <div style={{
      padding: '32px 24px', textAlign: 'center',
      color: '#6B7280', fontSize: 13, lineHeight: 1.6,
      border: '1px dashed #E5E7EB', borderRadius: 12, background: '#FAFBFC',
    }}
    >
      <div style={{ marginBottom: action ? 12 : 0 }}>{message}</div>
      {action}
    </div>
  );
}
