import { Navigate, Route, Routes, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { AuthBootstrapGate } from '../auth/AuthBootstrapGate.jsx';
import { AuthProvider } from '../auth/AuthContext.jsx';
import { LoginModal } from '../auth/LoginModal.jsx';
import { AdminLayout } from './analytics/AdminLayout.jsx';
import { AdminShellProvider, useAdminShell } from './analytics/AdminShellContext.jsx';
import { DashboardView } from './views/DashboardView.jsx';
import { TableauPedagogique } from './views/TableauPedagogique.jsx';
import { AuditPedagogique } from './views/AuditPedagogique.jsx';
import { Referentiel } from './views/Referentiel.jsx';
import { ExportCenter } from './views/ExportCenter.jsx';
import { DocumentsView, CourseMaterialsView } from './views/ContenusViews.jsx';
import { ActiviteIAView, ReglesView } from './views/ViewsIA.jsx';
import { AgentsModule } from './views/AgentsModule.jsx';
import { RuleModal } from './views/AIControlModule.jsx';
import {
  ADMIN_ANALYTICS_HOME, pathToView, VIEW_PATHS,
} from './adminRoutes.js';
import { AdminLanguageProvider } from './i18n/AdminLanguageProvider.jsx';
import { useAdminTranslation } from './i18n/useAdminTranslation.js';

function AdminViewRouter() {
  const { openRule } = useAdminShell();
  const location = useLocation();
  const activeView = pathToView(location.pathname);

  const ruleProps = { onCreateRule: openRule, onActivateRule: openRule };

  switch (activeView) {
    case 'overview':
      return <DashboardView {...ruleProps} />;
    case 'pedagogie':
      return <TableauPedagogique />;
    case 'audit':
      return <AuditPedagogique />;
    case 'referentiel':
      return <Referentiel />;
    case 'export-center':
      return <ExportCenter />;
    case 'docs':
      return <DocumentsView />;
    case 'supports':
      return <CourseMaterialsView />;
    case 'ai-activity':
      return <ActiviteIAView {...ruleProps} />;
    case 'ai-courses':
      return <AgentsModule {...ruleProps} />;
    case 'ai-control':
      return <ReglesView {...ruleProps} />;
    default:
      return <DashboardView {...ruleProps} />;
  }
}

function AdminAnalyticsShellInner() {
  const { user, loading } = useAuth();
  const { t } = useAdminTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const activeView = pathToView(location.pathname);
  const { ruleModalOpen, closeRuleModal, goToView } = useAdminShell();

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: '"DM Sans", system-ui, sans-serif', color: '#64748B',
      }}
      >
        {t('common.loading')}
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
    sessionStorage.setItem('kapsul_flash', t('common.accessRestricted'));
    return <Navigate to="/app" replace />;
  }

  return (
    <AdminLayout activeView={activeView} onNavigate={goToView}>
      <Routes>
        <Route index element={<Navigate to="vue-ensemble" replace />} />
        <Route path="vue-ensemble" element={<AdminViewRouter />} />
        <Route path="pedagogie" element={<AdminViewRouter />} />
        <Route path="mesure/audit" element={<AdminViewRouter />} />
        <Route path="mesure/referentiel" element={<AdminViewRouter />} />
        <Route path="mesure/exports" element={<AdminViewRouter />} />
        <Route path="contenus/documents" element={<AdminViewRouter />} />
        <Route path="contenus/supports" element={<AdminViewRouter />} />
        <Route path="ia/activite" element={<AdminViewRouter />} />
        <Route path="ia/usage-cours" element={<AdminViewRouter />} />
        <Route path="ia/controle" element={<AdminViewRouter />} />
        {/* Legacy path redirects */}
        <Route path="alertes" element={<Navigate to={ADMIN_ANALYTICS_HOME} replace />} />
        <Route path="rapports" element={<Navigate to={ADMIN_ANALYTICS_HOME} replace />} />
        <Route path="apprenants/*" element={<Navigate to={ADMIN_ANALYTICS_HOME} replace />} />
        <Route path="apprentissage/*" element={<Navigate to={ADMIN_ANALYTICS_HOME} replace />} />
        <Route path="administration/*" element={<Navigate to={ADMIN_ANALYTICS_HOME} replace />} />
        <Route path="users" element={<Navigate to={ADMIN_ANALYTICS_HOME} replace />} />
        <Route path="*" element={<Navigate to={ADMIN_ANALYTICS_HOME} replace />} />
      </Routes>
      {ruleModalOpen && <RuleModal onClose={closeRuleModal} />}
    </AdminLayout>
  );
}

function AdminAnalyticsShell() {
  return (
    <AdminShellProvider>
      <AdminAnalyticsShellInner />
    </AdminShellProvider>
  );
}

export function AdminAnalyticsApp() {
  return (
    <AuthProvider>
      <AuthBootstrapGate>
        <AdminLanguageProvider>
          <AdminAnalyticsShell />
        </AdminLanguageProvider>
      </AuthBootstrapGate>
    </AuthProvider>
  );
}

export { VIEW_PATHS };
export default AdminAnalyticsApp;
