import React from 'react';
import { AdminIcon } from '../design/primitives.jsx';
import { useAuth } from '../../auth/AuthContext.jsx';
import { useAdminTranslation } from '../i18n/useAdminTranslation.js';
import { useAdminTour } from '../AdminTourOverlay.jsx';

const NAV = [
  { sectionKey: 'pilotage', items: [
    { id: 'overview', navKey: 'overview', icon: 'home' },
  ]},
  { sectionKey: 'auditGovernance', items: [
    { id: 'audit', navKey: 'audit', icon: 'search' },
    { id: 'referentiel', navKey: 'referentiel', icon: 'book-open', tourKey: 'measurement-framework' },
  ]},
  { sectionKey: 'contenus', items: [
    { id: 'docs', navKey: 'docs', icon: 'file-text' },
    { id: 'supports', navKey: 'supports', icon: 'book-open' },
  ]},
  { sectionKey: 'ia', items: [
    { id: 'ai-activity', navKey: 'aiActivity', icon: 'activity' },
    { id: 'ai-courses', navKey: 'aiCourses', icon: 'pie-chart' },
    { id: 'ai-control', navKey: 'aiControl', icon: 'sliders', tourKey: 'mode-control' },
  ]},
];

function userInitials(user) {
  const name = user?.name || user?.email || '';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return 'AD';
}

function userDisplayName(user) {
  return user?.name || user?.email?.split('@')[0] || 'Administrateur';
}

function userRoleLabel(user, t) {
  if (user?.role === 'admin') return t('roles.administrator');
  if (user?.role === 'professor') return t('roles.professor');
  return t('roles.user');
}

export const AdminSidebar = ({ activeView, onNavigate }) => {
  const { t } = useAdminTranslation();
  const { user } = useAuth();
  const { startTour } = useAdminTour();
  const initials = userInitials(user);
  const displayName = userDisplayName(user);
  const roleLabel = userRoleLabel(user, t);

  return (
  <div style={{
    width: 260, flexShrink: 0,
    background: '#F1F5F9',
    borderRight: '1px solid #E2E8F0',
    display: 'flex', flexDirection: 'column',
    height: '100vh', overflow: 'hidden',
    position: 'sticky', top: 0,
  }}>
    <div style={{
      padding: '20px 20px 16px',
      borderBottom: '1px solid #E2E8F0',
      flexShrink: 0,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{
          width: 32, height: 32, borderRadius: 9,
          background: 'linear-gradient(135deg,#1D4ED8 0%,#06B6D4 100%)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}>
          <span style={{ color: '#fff', fontWeight: 900, fontSize: 14, letterSpacing: '-0.02em' }}>K</span>
        </div>
        <div>
          <div style={{ fontWeight: 800, fontSize: 15, color: '#111827', letterSpacing: '-0.01em', lineHeight: 1 }}>{t('brand.name')}</div>
          <div style={{ fontSize: 10, color: '#6B7280', fontWeight: 500, marginTop: 1 }}>{t('brand.subtitle')}</div>
        </div>
      </div>
    </div>

    <div style={{ flex: 1, overflow: 'auto', padding: '8px 10px 20px' }}>
      {NAV.map(({ sectionKey, items }) => (
        <div key={sectionKey} style={{ marginBottom: 4 }}>
          <div style={{
            padding: '10px 10px 4px',
            fontSize: 10, fontWeight: 700, letterSpacing: '0.09em',
            textTransform: 'uppercase', color: '#94A3B8',
          }}>{t(`sidebar.sections.${sectionKey}`)}</div>
          {items.map(item => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-tour={item.tourKey || undefined}
                onClick={() => onNavigate(item.id)}
                style={{
                display: 'flex', alignItems: 'center', gap: 9,
                width: '100%', padding: '8px 10px', borderRadius: 10,
                background: active ? '#DBEAFE' : 'transparent',
                color: active ? '#1D4ED8' : '#475569',
                border: active ? 'none' : 'none',
                borderLeft: active ? '3px solid #2563EB' : '3px solid transparent',
                fontWeight: active ? 600 : 500, fontSize: 13.5,
                fontFamily: 'inherit', cursor: 'pointer', textAlign: 'left',
                transition: 'all 150ms',
                paddingLeft: active ? 7 : 10,
              }}
                onMouseEnter={e => { if (!active) { e.currentTarget.style.background = '#E8EFFE'; e.currentTarget.style.color = '#1D4ED8'; } }}
                onMouseLeave={e => { if (!active) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#475569'; } }}>
                <AdminIcon name={item.icon} size={15} color={active ? '#2563EB' : '#94A3B8'} />
                {t(`sidebar.nav.${item.navKey}`)}
              </button>
            );
          })}
        </div>
      ))}
    </div>

    <div style={{
      padding: '12px 14px', borderTop: '1px solid #E2E8F0',
      flexShrink: 0,
    }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <div style={{
          width: 32, height: 32, borderRadius: '50%',
          background: 'linear-gradient(135deg,#1D4ED8,#7C3AED)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontWeight: 700, fontSize: 12, flexShrink: 0,
        }}>{initials}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 12.5, color: '#111827', lineHeight: 1.2 }}>{displayName}</div>
          <div style={{ fontSize: 11, color: '#6B7280' }}>{roleLabel}</div>
        </div>
        <AdminIcon name="settings" size={15} color="#94A3B8" />
      </div>
      <button
        type="button"
        onClick={startTour}
        style={{
          background: 'none', border: 'none', padding: 0,
          fontSize: 11, color: '#9CA3AF', cursor: 'pointer',
          fontFamily: 'inherit', fontWeight: 500,
        }}
      >
        {t('tour.replay')}
      </button>
    </div>
  </div>
  );
};
