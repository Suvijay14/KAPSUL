import { useAuth } from '../../auth/AuthContext.jsx';
import { AdminIcon } from './adminPrimitives.jsx';
import { VIEW_PATHS } from '../adminRoutes.js';

const NAV = [
  { section: 'PILOTAGE', items: [
    { id: 'overview', label: 'Vue d\'ensemble', icon: 'home' },
    { id: 'alerts', label: 'Alertes', icon: 'alert-triangle' },
    { id: 'reports', label: 'Rapports', icon: 'bar-chart-2' },
  ]},
  { section: 'MESURE PÉDAGOGIQUE', items: [
    { id: 'pedagogie', label: 'Tableau pédagogique', icon: 'target' },
    { id: 'audit', label: 'Audit pédagogique', icon: 'scale' },
    { id: 'referentiel', label: 'Référentiel de mesure', icon: 'grid' },
    { id: 'export-center', label: 'Centre d\'export', icon: 'download' },
  ]},
  { section: 'APPRENANTS', items: [
    { id: 'users', label: 'Utilisateurs', icon: 'users' },
    { id: 'classes', label: 'Classes', icon: 'graduation-cap' },
    { id: 'groups', label: 'Groupes', icon: 'layers' },
  ]},
  { section: 'APPRENTISSAGE', items: [
    { id: 'progress', label: 'Progression', icon: 'trending-up' },
    { id: 'revisions', label: 'Révisions', icon: 'repeat' },
    { id: 'evals', label: 'Évaluations', icon: 'clipboard-check' },
  ]},
  { section: 'IA & AGENTS', items: [
    { id: 'ai-activity', label: 'Activité IA', icon: 'activity' },
    { id: 'ai-courses', label: 'Usage par cours', icon: 'pie-chart' },
    { id: 'ai-control', label: 'Contrôle des modes', icon: 'sliders' },
  ]},
  { section: 'CONTENUS', items: [
    { id: 'docs', label: 'Documents', icon: 'file-text' },
    { id: 'supports', label: 'Supports de cours', icon: 'book-open' },
  ]},
  { section: 'ADMINISTRATION', items: [
    { id: 'roles', label: 'Rôles & permissions', icon: 'shield' },
    { id: 'integrations', label: 'Intégrations', icon: 'cpu' },
    { id: 'params', label: 'Paramètres', icon: 'settings' },
  ]},
];

function initials(name, email) {
  const src = (name || email || '?').trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

function roleLabel(role) {
  if (role === 'admin') return 'Administratrice';
  if (role === 'professor') return 'Professeur';
  return 'Utilisateur';
}

export function AdminSidebar({ activeView, onNavigate }) {
  const { user } = useAuth();
  const displayName = user?.full_name || user?.email || 'Compte';
  const role = roleLabel(user?.role);

  return (
    <div style={{
      width: 260, flexShrink: 0,
      background: '#F1F5F9',
      borderRight: '1px solid #E2E8F0',
      display: 'flex', flexDirection: 'column',
      height: '100vh', overflow: 'hidden',
      position: 'sticky', top: 0,
    }}
    >
      <div style={{
        padding: '20px 20px 16px',
        borderBottom: '1px solid #E2E8F0',
        flexShrink: 0,
      }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 9,
            background: 'linear-gradient(135deg,#1D4ED8 0%,#06B6D4 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}
          >
            <span style={{ color: '#fff', fontWeight: 900, fontSize: 14, letterSpacing: '-0.02em' }}>K</span>
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 15, color: '#111827', letterSpacing: '-0.01em', lineHeight: 1 }}>Kapsul</div>
            <div style={{ fontSize: 10, color: '#6B7280', fontWeight: 500, marginTop: 1 }}>Centre de pilotage</div>
          </div>
        </div>
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: '8px 10px 20px' }}>
        {NAV.map(({ section, items }) => (
          <div key={section} style={{ marginBottom: 4 }}>
            <div style={{
              padding: '10px 10px 4px',
              fontSize: 10, fontWeight: 700, letterSpacing: '0.09em',
              textTransform: 'uppercase', color: '#94A3B8',
            }}
            >
              {section}
            </div>
            {items.map((item) => {
              const active = !item.href && activeView === item.id;
              const style = {
                display: 'flex', alignItems: 'center', gap: 9,
                width: '100%', padding: '8px 10px', borderRadius: 10,
                background: active ? '#DBEAFE' : 'transparent',
                color: active ? '#1D4ED8' : '#475569',
                border: 'none',
                borderLeft: active ? '3px solid #2563EB' : '3px solid transparent',
                fontWeight: active ? 600 : 500, fontSize: 13.5,
                fontFamily: 'inherit', cursor: 'pointer', textAlign: 'left',
                transition: 'all 150ms',
                paddingLeft: active ? 7 : 10,
                textDecoration: 'none',
                boxSizing: 'border-box',
              };

              if (item.href) {
                return (
                  <a key={item.id} href={item.href} style={style}>
                    <AdminIcon name={item.icon} size={15} color="#94A3B8" />
                    {item.label}
                  </a>
                );
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  style={style}
                  title={VIEW_PATHS[item.id]}
                >
                  <AdminIcon name={item.icon} size={15} color={active ? '#2563EB' : '#94A3B8'} />
                  {item.label}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div style={{
        padding: '12px 14px', borderTop: '1px solid #E2E8F0',
        display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0,
      }}
      >
        <div style={{
          width: 32, height: 32, borderRadius: '50%',
          background: 'linear-gradient(135deg,#1D4ED8,#7C3AED)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontWeight: 700, fontSize: 12, flexShrink: 0,
        }}
        >
          {initials(displayName, user?.email)}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 12.5, color: '#111827', lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {displayName}
          </div>
          <div style={{ fontSize: 11, color: '#6B7280' }}>{role}</div>
        </div>
        <AdminIcon name="settings" size={15} color="#94A3B8" />
      </div>
    </div>
  );
}
