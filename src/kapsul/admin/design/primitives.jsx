import React, { useState, useEffect, useRef } from 'react';
import { useAdminTranslation, translatePedagoStatus, translateRuleStatus } from '../i18n/useAdminTranslation.js';


const ICON_PATHS = {
  'home': 'M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2zM9 22V12h6v10',
  'bar-chart-2': 'M18 20V10M12 20V4M6 20v-6',
  'users': 'M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75',
  'user-check': 'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 7a4 4 0 100 8 4 4 0 000-8zM16 11l2 2 4-4',
  'book-open': 'M2 3h6a4 4 0 014 4v14a3 3 0 00-3-3H2zM22 3h-6a4 4 0 00-4 4v14a3 3 0 013-3h7z',
  'cpu': 'M18 4H6a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2zM9 9h6M9 12h6M9 15h4',
  'file-text': 'M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8',
  'shield': 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  'settings': 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z',
  'search': 'M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z',
  'bell': 'M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0',
  'chevron-down': 'M6 9l6 6 6-6',
  'chevron-right': 'M9 18l6-6-6-6',
  'plus': 'M12 5v14M5 12h14',
  'x': 'M18 6L6 18M6 6l12 12',
  'check': 'M20 6L9 17l-5-5',
  'edit': 'M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z',
  'trash-2': 'M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6M10 11v6M14 11v6',
  'download': 'M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3',
  'arrow-up': 'M12 19V5M5 12l7-7 7 7',
  'arrow-down': 'M12 5v14M19 12l-7 7-7-7',
  'arrow-right': 'M5 12h14M12 5l7 7-7 7',
  'arrow-left': 'M19 12H5M12 19l-7-7 7-7',
  'trending-up': 'M23 6l-9.5 9.5-5-5L1 18M17 6h6v6',
  'trending-down': 'M23 18l-9.5-9.5-5 5L1 6M17 18h6v-6',
  'alert-triangle': 'M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01',
  'alert-circle': 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 8v4M12 16h.01',
  'zap': 'M13 2L3 14h9l-1 8 10-12h-9l1-8z',
  'target': 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 16a4 4 0 100-8 4 4 0 000 8zM12 13a1 1 0 100-2 1 1 0 000 2z',
  'activity': 'M22 12h-4l-3 9L9 3l-3 9H2',
  'flag': 'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7',
  'layers': 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  'lightbulb': 'M9 18h6M10 22h4M12 2a7 7 0 00-7 7c0 2.38 1.19 4.47 3 5.74V17a1 1 0 001 1h6a1 1 0 001-1v-2.26c1.81-1.27 3-3.36 3-5.74a7 7 0 00-7-7z',
  'eye': 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 9a3 3 0 100 6 3 3 0 000-6z',
  'eye-off': 'M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24M1 1l22 22',
  'package': 'M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 002 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16zM3.27 6.96L12 12.01l8.73-5.05M12 22.08V12',
  'repeat': 'M17 1l4 4-4 4M3 11V9a4 4 0 014-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 01-4 4H3',
  'clipboard-check': 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4',
  'compass': 'M12 22a10 10 0 100-20 10 10 0 000 20zM16.24 7.76l-2.12 6.36-6.36 2.12 2.12-6.36 6.36-2.12z',
  'dumbbell': 'M14.4 14.4L9.6 9.6M18 6l-2-2a1 1 0 00-1.41 0L3.17 15.41a1 1 0 000 1.41l2 2a1 1 0 001.41 0L18 7.41A1 1 0 0018 6zM6 20l-2-2M18 8l2 2',
  'graduation-cap': 'M22 10v6M2 10l10-5 10 5-10 5-10-5zM6 12v5c3 3 9 3 12 0v-5',
  'lock': 'M19 11H5a2 2 0 00-2 2v7a2 2 0 002 2h14a2 2 0 002-2v-7a2 2 0 00-2-2zM7 11V7a5 5 0 0110 0v4',
  'message-square': 'M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z',
  'external-link': 'M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3',
  'pie-chart': 'M21.21 15.89A10 10 0 118.11 2.79M22 12A10 10 0 0012 2v10z',
  'calendar': 'M3 4h18v16H3zM16 2v4M8 2v4M3 10h18',
  'clock': 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 6v6l4 2',
  'user-x': 'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 7a4 4 0 100 8 4 4 0 000-8zM17 11l5 5M22 11l-5 5',
  'book': 'M4 19.5A2.5 2.5 0 016.5 17H20M4 19.5A2.5 2.5 0 016.5 22H20V2H6.5A2.5 2.5 0 004 4.5v15z',
  'grid': 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  'sliders': 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  'send': 'M22 2L11 13M22 2L15 22l-4-9-9-4 20-7z',
  'user-plus': 'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 7a4 4 0 100 8 4 4 0 000-8zM20 8v6M23 11h-6',
  'git-merge': 'M6 3v12M6 9a9 9 0 009 9M18 3a3 3 0 100 6 3 3 0 000-6zM6 3a3 3 0 100 6 3 3 0 000-6z',
  'scale': 'M12 3v18M5 8l-3 6a3 3 0 006 0zM19 8l-3 6a3 3 0 006 0zM5 8h14M9 21h6',
};

const AdminIcon = ({ name, size = 16, color = 'currentColor', strokeWidth = 1.8 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
    style={{ flexShrink: 0 }}>
    <path d={ICON_PATHS[name] || ''} />
  </svg>
);

const AdminBadge = ({ children, color = '#2563EB', bg = '#EFF6FF', border = '#BFDBFE', dot = false }) => (
  <span style={{
    display: 'inline-flex', alignItems: 'center', gap: 4,
    padding: '3px 8px', borderRadius: 9999, fontSize: 11, fontWeight: 600,
    color, background: bg, border: `1px solid ${border}`, whiteSpace: 'nowrap',
  }}>
    {dot && <span style={{ width: 5, height: 5, borderRadius: '50%', background: color, flexShrink: 0 }} />}
    {children}
  </span>
);

const DemoDataBadge = ({ style = {} }) => {
  const { t } = useAdminTranslation();
  return (
    <span
      title={t('common.demoData')}
      style={{
        position: 'absolute',
        top: 10,
        right: 10,
        zIndex: 1,
        fontSize: 10,
        fontWeight: 600,
        color: '#9CA3AF',
        background: '#F9FAFB',
        border: '1px solid #E5E7EB',
        padding: '2px 7px',
        borderRadius: 9999,
        letterSpacing: '0.02em',
        pointerEvents: 'none',
        ...style,
      }}
    >
      {t('common.demoData')}
    </span>
  );
};

const AdminCard = ({ children, style = {}, padding = 20, hover = false }) => {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      onMouseEnter={() => hover && setHovered(true)}
      onMouseLeave={() => hover && setHovered(false)}
      style={{
        background: '#FFFFFF', border: '1px solid #E5E7EB',
        borderRadius: 16, padding,
        boxShadow: hovered
          ? '0 8px 30px rgba(15,23,42,.09)'
          : '0 2px 8px rgba(15,23,42,.05)',
        transition: 'box-shadow 200ms',
        ...style,
      }}>
      {children}
    </div>
  );
};

const SectionHeader = ({ title, subtitle, action, tooltip }) => (
  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
      <div>
        <div style={{ fontWeight: 700, fontSize: 16, color: '#111827', letterSpacing: '-0.01em' }}>{title}</div>
        {subtitle && <div style={{ fontSize: 13, color: '#6B7280', marginTop: 2 }}>{subtitle}</div>}
      </div>
      {tooltip && <InfoTooltip text={tooltip} />}
    </div>
    {action}
  </div>
);

const InfoTooltip = ({ text, size = 14 }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex', flexShrink: 0, marginTop: 2 }}>
      <button
        type="button"
        aria-label="Info"
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        style={{
          width: size + 6,
          height: size + 6,
          borderRadius: '50%',
          border: '1px solid #E5E7EB',
          background: '#F9FAFB',
          color: '#6B7280',
          fontSize: size - 2,
          fontWeight: 700,
          cursor: 'help',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'inherit',
          padding: 0,
          lineHeight: 1,
        }}
      >
        i
      </button>
      {open && (
        <div
          role="tooltip"
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            marginTop: 6,
            zIndex: 50,
            width: 280,
            padding: '10px 12px',
            background: '#111827',
            color: '#F9FAFB',
            fontSize: 12,
            lineHeight: 1.55,
            borderRadius: 10,
            boxShadow: '0 8px 24px rgba(15,23,42,0.18)',
            fontWeight: 400,
          }}
        >
          {text}
        </div>
      )}
    </span>
  );
};

const StatusBadge = ({ status }) => {
  const { t } = useAdminTranslation();
  const map = {
    'Actif':      { color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0' },
    'Planifié':   { color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE' },
    'Expiré':     { color: '#6B7280', bg: '#F9FAFB', border: '#E5E7EB' },
    'Suspendu':   { color: '#F97316', bg: '#FFF7ED', border: '#FED7AA' },
    'Conflit':    { color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' },
  };
  const s = map[status] || map['Actif'];
  return <AdminBadge color={s.color} bg={s.bg} border={s.border} dot>{translateRuleStatus(t, status)}</AdminBadge>;
};

const PrimaryBtn = ({ children, onClick, icon, small = false }) => (
  <button onClick={onClick} style={{
    display: 'inline-flex', alignItems: 'center', gap: 6,
    background: '#1D4ED8', color: '#fff', border: 'none',
    padding: small ? '7px 12px' : '10px 18px',
    borderRadius: small ? 9 : 11,
    fontWeight: 600, fontSize: small ? 12 : 13,
    fontFamily: 'inherit', cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(29,78,216,.25)',
    transition: 'background 150ms',
  }}
    onMouseEnter={e => e.currentTarget.style.background = '#1e40af'}
    onMouseLeave={e => e.currentTarget.style.background = '#1D4ED8'}>
    {icon && <AdminIcon name={icon} size={small ? 13 : 15} color="#fff" />}
    {children}
  </button>
);

const GhostBtn = ({ children, onClick, icon, small = false }) => (
  <button onClick={onClick} style={{
    display: 'inline-flex', alignItems: 'center', gap: 6,
    background: '#fff', color: '#374151',
    border: '1px solid #E5E7EB',
    padding: small ? '6px 11px' : '9px 16px',
    borderRadius: small ? 9 : 11,
    fontWeight: 500, fontSize: small ? 12 : 13,
    fontFamily: 'inherit', cursor: 'pointer',
    transition: 'border-color 150ms, background 150ms',
  }}
    onMouseEnter={e => { e.currentTarget.style.borderColor = '#1D4ED8'; e.currentTarget.style.color = '#1D4ED8'; }}
    onMouseLeave={e => { e.currentTarget.style.borderColor = '#E5E7EB'; e.currentTarget.style.color = '#374151'; }}>
    {icon && <AdminIcon name={icon} size={small ? 13 : 15} color="currentColor" />}
    {children}
  </button>
);

// Statuts pédagogiques (§6.4 du cahier technique) — jamais de rouge permanent, statuts temporaires
const PEDAGO_STATUS = {
  'Maîtrisé et maintenu':  { color: '#15803D', bg: '#F0FDF4', border: '#BBF7D0' },
  'En consolidation':      { color: '#1D4ED8', bg: '#EFF6FF', border: '#BFDBFE' },
  'À étayer':              { color: '#B45309', bg: '#FFFBEB', border: '#FDE68A' },
  'À observer davantage':  { color: '#475569', bg: '#F1F5F9', border: '#E2E8F0' },
  'Données insuffisantes': { color: '#6B7280', bg: '#F9FAFB', border: '#E5E7EB' },
};

const PedagoStatusBadge = ({ status }) => {
  const { t } = useAdminTranslation();
  const s = PEDAGO_STATUS[status] || PEDAGO_STATUS['Données insuffisantes'];
  return <AdminBadge color={s.color} bg={s.bg} border={s.border} dot>{translatePedagoStatus(t, status)}</AdminBadge>;
};

const AdminEmptyCard = ({ icon = 'activity', message }) => (
  <AdminCard style={{ textAlign: 'center', padding: '36px 24px' }}>
    <div style={{
      width: 44, height: 44, borderRadius: 12, background: '#F1F5F9',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      margin: '0 auto 14px',
    }}
    >
      <AdminIcon name={icon} size={20} color="#9CA3AF" />
    </div>
    <p style={{ margin: 0, fontSize: 13.5, color: '#6B7280', lineHeight: 1.55, maxWidth: 360, marginInline: 'auto' }}>
      {message}
    </p>
  </AdminCard>
);

// Agent color map
const AGENT_COLORS = {
  'Explication': '#2563EB',
  'Socratique':  '#7C3AED',
  'Entraînement': '#F97316',
  'Vérification': '#16A34A',
  'Révision':    '#6D28D9',
};


export {
  AdminIcon, AdminBadge, AdminCard, AdminEmptyCard, SectionHeader, StatusBadge,
  PrimaryBtn, GhostBtn, AGENT_COLORS, PEDAGO_STATUS, PedagoStatusBadge,
  DemoDataBadge, InfoTooltip,
};
