import { useNavigate } from 'react-router-dom';
import { AdminCard, AdminIcon } from '../adminPrimitives.jsx';
import { useAdminShell } from '../AdminShellContext.jsx';

const ACTIONS = [
  { label: 'Créer une classe', icon: 'graduation-cap', color: '#2563EB', view: 'classes' },
  { label: 'Inviter des utilisateurs', icon: 'user-plus', color: '#0891B2', view: 'users' },
  { label: 'Exporter un rapport', icon: 'download', color: '#16A34A', view: 'reports' },
  { label: 'Créer une règle', icon: 'flag', color: '#7C3AED', action: 'rule' },
  { label: 'Session de révision', icon: 'repeat', color: '#6D28D9', view: 'revisions' },
  { label: 'Étudiants à accompagner', icon: 'user-check', color: '#F97316', view: 'users' },
];

export function QuickActions() {
  const navigate = useNavigate();
  const { openRuleModal, viewPaths } = useAdminShell();

  const handleClick = (a) => {
    if (a.action === 'rule') {
      openRuleModal();
      return;
    }
    if (a.view && viewPaths[a.view]) {
      navigate(viewPaths[a.view]);
    }
  };

  return (
    <AdminCard padding={16}>
      <div style={{
        fontSize: 12, fontWeight: 700, color: '#9CA3AF',
        textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12,
      }}
      >
        Actions rapides
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {ACTIONS.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={() => handleClick(a)}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 7,
              background: '#F8FAFC', border: '1px solid #E5E7EB',
              padding: '8px 14px', borderRadius: 10,
              fontWeight: 500, fontSize: 12.5, color: '#374151',
              fontFamily: 'inherit', cursor: 'pointer', transition: 'all 150ms',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = `${a.color}12`;
              e.currentTarget.style.borderColor = `${a.color}44`;
              e.currentTarget.style.color = a.color;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#F8FAFC';
              e.currentTarget.style.borderColor = '#E5E7EB';
              e.currentTarget.style.color = '#374151';
            }}
          >
            <AdminIcon name={a.icon} size={14} color={a.color} />
            {a.label}
          </button>
        ))}
      </div>
    </AdminCard>
  );
}
