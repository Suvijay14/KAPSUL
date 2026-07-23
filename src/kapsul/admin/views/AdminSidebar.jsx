import React from 'react';
import { AdminIcon } from '../design/primitives.jsx';
import { useAuth } from '../../auth/AuthContext.jsx';

const NAV = [
  { section: 'PILOTAGE', items: [
    { id: 'overview', label: 'Vue d\'ensemble', icon: 'home' },
  ]},
  { section: 'MESURE PÉDAGOGIQUE', items: [
    { id: 'pedagogie', label: 'Tableau pédagogique', icon: 'target' },
  ]},
  { section: 'AUDIT & GOUVERNANCE', items: [
    { id: 'audit', label: 'Audit pédagogique', icon: 'search' },
    { id: 'referentiel', label: 'Référentiel de mesure', icon: 'book-open' },
    { id: 'export-center', label: 'Centre d\'export', icon: 'package' },
  ]},
  { section: 'CONTENUS', items: [
    { id: 'docs', label: 'Documents', icon: 'file-text' },
    { id: 'supports', label: 'Supports de cours', icon: 'book-open' },
  ]},
  { section: 'IA & AGENTS', items: [
    { id: 'ai-activity', label: 'Activité IA', icon: 'activity' },
    { id: 'ai-courses', label: 'Usage par cours', icon: 'pie-chart' },
    { id: 'ai-control', label: 'Contrôle des modes', icon: 'sliders' },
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

function userRoleLabel(user) {
  if (user?.role === 'admin') return 'Administrateur';
  if (user?.role === 'professor') return 'Professeur';
  return 'Utilisateur';
}

export const AdminSidebar = ({ activeView, onNavigate }) => {
  const { user } = useAuth();
  const initials = userInitials(user);
  const displayName = userDisplayName(user);
  const roleLabel = userRoleLabel(user);

  return (
  <div style={{
    width: 260, flexShrink: 0,
    background: '#F1F5F9',
    borderRight: '1px solid #E2E8F0',
    display: 'flex', flexDirection: 'column',
    height: '100vh', overflow: 'hidden',
    position: 'sticky', top: 0,
  }}>
    {/* Logo */}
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
          <div style={{ fontWeight: 800, fontSize: 15, color: '#111827', letterSpacing: '-0.01em', lineHeight: 1 }}>Kapsul</div>
          <div style={{ fontSize: 10, color: '#6B7280', fontWeight: 500, marginTop: 1 }}>Centre de pilotage</div>
        </div>
      </div>
    </div>

    {/* Nav */}
    <div style={{ flex: 1, overflow: 'auto', padding: '8px 10px 20px' }}>
      {NAV.map(({ section, items }) => (
        <div key={section} style={{ marginBottom: 4 }}>
          <div style={{
            padding: '10px 10px 4px',
            fontSize: 10, fontWeight: 700, letterSpacing: '0.09em',
            textTransform: 'uppercase', color: '#94A3B8',
          }}>{section}</div>
          {items.map(item => {
            const active = activeView === item.id;
            return (
              <button key={item.id} onClick={() => onNavigate(item.id)} style={{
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
                {item.label}
              </button>
            );
          })}
        </div>
      ))}
    </div>

    {/* Bottom user card */}
    <div style={{
      padding: '12px 14px', borderTop: '1px solid #E2E8F0',
      display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0,
    }}>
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
  </div>
  );
};
