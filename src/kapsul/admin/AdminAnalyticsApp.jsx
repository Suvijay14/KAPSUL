import { Navigate, Route, Routes, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { AuthBootstrapGate } from '../auth/AuthBootstrapGate.jsx';
import { AuthProvider } from '../auth/AuthContext.jsx';
import { LoginModal } from '../auth/LoginModal.jsx';
import { AdminLayout } from './analytics/AdminLayout.jsx';
import { AdminShellProvider, useAdminShell } from './analytics/AdminShellContext.jsx';
import { DashboardView } from './analytics/dashboard/DashboardView.jsx';
import { RuleModal } from './analytics/dashboard/RuleModal.jsx';
import { TableauPedagogique } from './analytics/TableauPedagogique.jsx';
import { UtilisateursView } from './analytics/UtilisateursView.jsx';
import { AlertesView, RapportsView } from './analytics/views/PilotageViews.jsx';
import {
  AuditPedagogiqueView, ExportCenterView, ReferentielMesureView,
} from './analytics/views/PedagogieExtraViews.jsx';
import { ClassesView, GroupesView } from './analytics/views/ApprenantsViews.jsx';
import {
  ProgressionView, RevisionsView, EvaluationsView,
} from './analytics/views/ApprentissageViews.jsx';
import {
  ActiviteIAView, ControleModesView, UsageParCoursView,
} from './analytics/views/IAViews.jsx';
import { DocumentsView, SupportsView } from './analytics/views/ContenusViews.jsx';
import {
  IntegrationsView, ParametresView, RolesView,
} from './analytics/views/AdministrationViews.jsx';
import {
  ADMIN_ANALYTICS_HOME, pathToView, VIEW_PATHS,
} from './adminRoutes.js';

function AdminAnalyticsShellInner() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const activeView = pathToView(location.pathname);
  const {
    period, setPeriod, selectedClass, setSelectedClass, classOptions,
    ruleModalOpen, closeRuleModal, goToView,
  } = useAdminShell();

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

  return (
    <AdminLayout
      activeView={activeView}
      onNavigate={goToView}
      period={period}
      setPeriod={setPeriod}
      selectedClass={selectedClass}
      setSelectedClass={setSelectedClass}
      classOptions={classOptions}
    >
      <Routes>
        <Route index element={<Navigate to="vue-ensemble" replace />} />
        <Route path="vue-ensemble" element={<DashboardView />} />
        <Route path="alertes" element={<AlertesView />} />
        <Route path="rapports" element={<RapportsView />} />
        <Route path="pedagogie" element={<TableauPedagogique />} />
        <Route path="mesure/audit" element={<AuditPedagogiqueView />} />
        <Route path="mesure/referentiel" element={<ReferentielMesureView />} />
        <Route path="mesure/exports" element={<ExportCenterView />} />
        <Route path="apprenants/utilisateurs" element={<UtilisateursView />} />
        <Route path="apprenants/classes" element={<ClassesView />} />
        <Route path="apprenants/groupes" element={<GroupesView />} />
        <Route path="apprentissage/progression" element={<ProgressionView />} />
        <Route path="apprentissage/revisions" element={<RevisionsView />} />
        <Route path="apprentissage/evaluations" element={<EvaluationsView />} />
        <Route path="ia/activite" element={<ActiviteIAView />} />
        <Route path="ia/usage-cours" element={<UsageParCoursView />} />
        <Route path="ia/controle" element={<ControleModesView />} />
        <Route path="contenus/documents" element={<DocumentsView />} />
        <Route path="contenus/supports" element={<SupportsView />} />
        <Route path="administration/roles" element={<RolesView />} />
        <Route path="administration/integrations" element={<IntegrationsView />} />
        <Route path="administration/parametres" element={<ParametresView />} />
        {/* Legacy path redirects */}
        <Route path="users" element={<Navigate to="/admin/apprenants/utilisateurs" replace />} />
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
        <AdminAnalyticsShell />
      </AuthBootstrapGate>
    </AuthProvider>
  );
}

export { VIEW_PATHS };
export default AdminAnalyticsApp;
