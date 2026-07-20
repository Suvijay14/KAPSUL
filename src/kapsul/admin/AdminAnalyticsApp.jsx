import { Navigate, Route, Routes, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { AuthBootstrapGate } from '../auth/AuthBootstrapGate.jsx';
import { AuthProvider } from '../auth/AuthContext.jsx';
import { LoginModal } from '../auth/LoginModal.jsx';
import { AdminLayout } from './analytics/AdminLayout.jsx';
import { OverviewStub } from './analytics/OverviewStub.jsx';
import { TableauPedagogique } from './analytics/TableauPedagogique.jsx';
import { UtilisateursView } from './analytics/UtilisateursView.jsx';
import { ADMIN_ANALYTICS_HOME } from './adminRoutes.js';

const VIEW_PATHS = {
  overview: '/admin/vue-ensemble',
  pedagogie: '/admin/pedagogie',
  users: '/admin/users',
};

function pathToView(pathname) {
  if (pathname.startsWith('/admin/pedagogie')) return 'pedagogie';
  if (pathname.startsWith('/admin/users')) return 'users';
  if (pathname === '/admin' || pathname.startsWith('/admin/vue-ensemble')) return 'overview';
  return 'overview';
}

function AdminAnalyticsShell() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const activeView = pathToView(location.pathname);

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: '"DM Sans", system-ui, sans-serif', color: '#64748B',
      }}
      >
        Chargement…
      </div>
    );
  }

  if (!user) {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: '#F8FAFC', padding: 24,
      }}
      >
        <LoginModal
          defaultRole="Professeur"
          onSuccess={(role) => {
            if (role === 'admin' || role === 'professor') {
              navigate(ADMIN_ANALYTICS_HOME, { replace: true });
            } else {
              window.location.href = '/app';
            }
          }}
        />
      </div>
    );
  }

  if (user.role !== 'admin' && user.role !== 'professor') {
    sessionStorage.setItem('kapsul_flash', 'Accès réservé aux administrateurs');
    return <Navigate to="/app" replace />;
  }

  const handleNavigate = (viewId) => {
    navigate(VIEW_PATHS[viewId] || ADMIN_ANALYTICS_HOME);
  };

  return (
    <AdminLayout
      activeView={activeView}
      onNavigate={handleNavigate}
      setPeriod={undefined}
      setSelectedClass={undefined}
    >
      <Routes>
        <Route index element={<Navigate to={ADMIN_ANALYTICS_HOME} replace />} />
        <Route
          path="vue-ensemble"
          element={<OverviewStub onGoPedagogie={() => navigate('/admin/pedagogie')} />}
        />
        <Route path="pedagogie" element={<TableauPedagogique />} />
        <Route path="users" element={<UtilisateursView />} />
        <Route path="*" element={<Navigate to={ADMIN_ANALYTICS_HOME} replace />} />
      </Routes>
    </AdminLayout>
  );
}

export function AdminAnalyticsApp() {
  return (
    <AuthProvider>
      <AuthBootstrapGate>
        <AdminAnalyticsShell />
      </AuthBootstrapGate>
    </AuthProvider>
  );
}

export default AdminAnalyticsApp;
