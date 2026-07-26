import { Component, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { KapsulProvider, useKapsul, SidebarV1, SidebarV2, KAPSUL_THEME, StudentDashboardScreen, MobileMenuButton } from './kapsul/shell.jsx';
import { AppHeader } from './kapsul/AppHeader.jsx';
import {
  StudioScreen, PulseScreen, StoreScreen, RagScreen, PlaceholderScreen,
  LicenseScreen, ApiKeysScreen,
} from './kapsul/screens-admin.jsx';
import { ProfessorClasses } from './kapsul/professor/ProfessorClasses.jsx';
import { ProfessorAnalytics } from './kapsul/professor/ProfessorAnalytics.jsx';
import { ProfessorToolScreen } from './kapsul/professor/ProfessorTools.jsx';
import { AdminLibrary } from './kapsul/chat-mvp/AdminLibrary.jsx';
import { StudentLibrary } from './kapsul/chat-mvp/StudentLibrary.jsx';
import { CreativeStudio } from './kapsul/student/CreativeStudio.jsx';
import { OrganiserScreen } from './kapsul/student/OrganiserScreen.jsx';
import { SubjectsScreen } from './kapsul/student/SubjectsScreen.jsx';
import { StudentCalendarScreen } from './kapsul/student/StudentCalendarScreen.jsx';
import { StudentFlashcardsScreen } from './kapsul/student/StudentFlashcardsScreen.jsx';
import { StudentAnalyticsScreen } from './kapsul/student/StudentAnalyticsScreen.jsx';
import { StudentMindMapScreen } from './kapsul/student/StudentMindMapScreen.jsx';
import { DevTweaks } from './DevTweaks.jsx';
import { AuthProvider, useAuth } from './kapsul/auth/AuthContext.jsx';
import { AuthBootstrapGate } from './kapsul/auth/AuthBootstrapGate.jsx';
import { DemoModeProvider } from './demo/demoMode.jsx';
import { LearningStateProvider } from './kapsul/student/useLearningState.jsx';
import { AdminAnalyticsApp } from './kapsul/admin/AdminAnalyticsApp.jsx';
import CampaignPage from './campaign/CampaignPage.jsx';
import { FounderAnalytics } from './campaign/FounderAnalytics.jsx';
import { SettingsScreen } from './kapsul/SettingsScreen.jsx';
import { OnboardingGate } from './kapsul/onboarding/OnboardingGate.jsx';
import { HelperTipsProvider } from './kapsul/onboarding/HelperTipsContext.jsx';
import { useDemoMode } from './demo/demoMode.jsx';
import { isStudentScreenAllowed } from './kapsul/student/sidebarFeatureFlags.js';
import { StudentHiddenScreen } from './kapsul/student/StudentHiddenScreen.jsx';
import Landing from './pages/landing/Landing.jsx';
import LoginPage from './pages/LoginPage.jsx';
import {
  ADMIN_ANALYTICS_HOME,
  LEGACY_ADMIN_DOCUMENTS_ROUTE,
  isLegacyAdminScreen,
} from './kapsul/admin/adminRoutes.js';
import { Toast } from './kapsul/primitives.jsx';

const TWEAK_DEFAULTS = {
  version: 'v1',
  role: 'student',
  lang: 'fr',
  screen: 'dashboard',
};

function parseHash() {
  const h = (location.hash || '').replace(/^#/, '');
  if (!h) return null;
  const parts = h.split('/');
  if (parts.length < 4) return null;
  return { version: parts[0], role: parts[1], screen: parts[2], lang: parts[3] };
}

function KapsulApp() {
  const hash = location.hash || '';
  if (hash === '#admin' || hash.includes('admin-panel')) {
    window.location.replace(ADMIN_ANALYTICS_HOME);
    return null;
  }

  const fromHash = parseHash();
  const initial = fromHash || TWEAK_DEFAULTS;

  return (
    <AuthProvider>
      <AuthBootstrapGate>
        <DemoModeProvider>
          <LearningStateProvider>
            <KapsulProvider initial={initial}>
              <AppShell />
              {import.meta.env.DEV && <DevTweaks />}
            </KapsulProvider>
          </LearningStateProvider>
        </DemoModeProvider>
      </AuthBootstrapGate>
    </AuthProvider>
  );
}

class AppErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh', display: 'flex', alignItems: 'center',
          justifyContent: 'center', background: '#fafafa',
          flexDirection: 'column', gap: 16,
        }}
        >
          <div style={{ fontSize: 18, fontWeight: 600, color: '#111827' }}>
            Something went wrong
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              padding: '10px 20px', background: '#2563EB', color: '#fff',
              border: 'none', borderRadius: 10, cursor: 'pointer',
              fontWeight: 600, fontSize: 14,
            }}
          >
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <BrowserRouter>
      <AppErrorBoundary>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/campaign" element={<CampaignPage />} />
          <Route path="/analyticsofcampaign" element={<FounderAnalytics />} />
          <Route path="/admin/*" element={<AdminAnalyticsApp />} />
          <Route path="/app/*" element={<KapsulApp />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppErrorBoundary>
    </BrowserRouter>
  );
}

class ScreenErrorBoundary extends Component {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('=== KAPSUL CRASH ===', error);
    console.error('=== COMPONENT STACK ===', info.componentStack);
    this.setState({ hasError: true, error });
  }

  componentDidUpdate(prevProps) {
    if (!prevProps.active && this.props.active && this.state.hasError) {
      this.setState({ hasError: false, error: null });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 24 }}>
          <p style={{ margin: '0 0 8px', fontWeight: 600, color: '#F87171', fontFamily: 'monospace', fontSize: 13 }}>
            Something went wrong in this screen.
          </p>
          <p style={{ color: 'red', fontFamily: 'monospace', fontSize: 13 }}>
            {this.state.error?.message}
          </p>
          <pre style={{ color: '#666', fontSize: 11, whiteSpace: 'pre-wrap' }}>
            {this.state.error?.stack?.slice(0, 600)}
          </pre>
          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, error: null })}
              style={{
                padding: '8px 16px', borderRadius: 6, border: 'none',
                background: '#2563EB', color: '#fff', cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                padding: '8px 16px', borderRadius: 6, border: '1px solid #E5E7EB',
                background: '#fff', color: '#374151', cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppShell() {
  const { version, role, screen, setScreen, lang, t, setRole, mobileNavOpen, setMobileNavOpen } = useKapsul();
  const { demoMode } = useDemoMode();
  const { user, loading: authLoading } = useAuth();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';
  const [flash, setFlash] = useState(null);

  useEffect(() => {
    const msg = sessionStorage.getItem('kapsul_flash');
    if (!msg) return;
    sessionStorage.removeItem('kapsul_flash');
    setFlash(msg);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user?.id) {
      window.location.replace('/login');
      return;
    }
    if (user.role && user.role !== role) setRole(user.role);

    const effectiveRole = user.role || role;

    if (effectiveRole === 'admin') {
      if (isLegacyAdminScreen(screen)) {
        window.location.replace(LEGACY_ADMIN_DOCUMENTS_ROUTE);
        return;
      }
      window.location.replace(ADMIN_ANALYTICS_HOME);
      return;
    }

    if (effectiveRole === 'professor') {
      window.location.replace(ADMIN_ANALYTICS_HOME);
      return;
    }

    if (screen === 'auth') setScreen('dashboard');
  }, [user?.id, user?.role, role, screen, setRole, setScreen, authLoading]);

  useEffect(() => {
    if (role === 'professor' && screen === 'chat') {
      setScreen('studio');
    }
  }, [role, screen, setScreen]);

  const activeScreen = role === 'professor' && screen === 'chat' ? 'studio' : screen;

  if (authLoading || !user) {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'linear-gradient(160deg, #FFF1E0 0%, #FAF7F2 40%, #EEF4FE 100%)',
        color: '#64748B', fontFamily: 'Inter, system-ui, sans-serif',
      }}
      >
        {lang === 'en' ? 'Loading…' : 'Chargement…'}
      </div>
    );
  }

  const Sidebar = isV2 ? SidebarV2 : SidebarV1;
  const screens = {
    dashboard: StudentDashboardScreen,
    chat: StudentLibrary,
    studio: StudioScreen,
    classes: ProfessorClasses,
    analytics: ProfessorAnalytics,
    radar: ProfessorAnalytics,
    grader: () => <ProfessorToolScreen tool="grader" />,
    synth: () => <ProfessorToolScreen tool="synth" />,
    translator: () => <ProfessorToolScreen tool="translator" />,
    pulse: PulseScreen,
    store: StoreScreen,
    rag: role === 'admin' ? AdminLibrary : RagScreen,
    license: LicenseScreen,
    apikeys: ApiKeysScreen,
    settings: SettingsScreen,
  };
  const Screen = screens[activeScreen] || (() => <PlaceholderScreen label={activeScreen} />);

  const isStudent = role === 'student';

  const headerTitleMap = {
    dashboard: t.kapsulHub,
    chat: t.aiChat,
    settings: t.settings,
    matieres: t.subjectsTitle,
    flashcards: t.flashcardsTitle,
    mindmap: t.mindMapTitle,
    calendar: t.calendarTitle,
    analytics: isStudent ? t.studentAnalytics : t.professorAnalytics,
    studio: t.studioLabel,
    classes: t.myClasses,
    radar: t.professorAnalytics,
    pulse: t.pulseTitle,
    store: t.storeTitle,
    rag: t.ragTitle,
  };

  const studentScreens = {
    dashboard: StudentDashboardScreen,
    chat: StudentLibrary,
    matieres: SubjectsScreen,
    flashcards: StudentFlashcardsScreen,
    mindmap: StudentMindMapScreen,
    calendar: StudentCalendarScreen,
    analytics: StudentAnalyticsScreen,
    word: () => <CreativeStudio tool="word" />,
    ppt: () => <CreativeStudio tool="ppt" />,
    excel: () => <CreativeStudio tool="excel" />,
    todo: () => <OrganiserScreen view="todo" />,
    collab: () => <OrganiserScreen view="collab" />,
    settings: SettingsScreen,
  };

  const professorFullBleed = role === 'professor' && ['studio', 'radar', 'analytics'].includes(activeScreen);
  const showAppHeader = isStudent
    ? activeScreen !== 'pulse'
    : (!isV2 && activeScreen !== 'chat' && activeScreen !== 'pulse' && !professorFullBleed);
  // Global AppHeader includes mobile menu; chat uses it instead of a separate chat header bar
  const showMobileMenuBar = !showAppHeader && activeScreen !== 'chat';
  const screenShellStyle = {
    flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0,
  };

  const StudentScreen = studentScreens[activeScreen];

  return (
    <div className="kapsul-app-shell" style={{
      width: '100%', height: '100%', display: 'flex',
      background: k.bg, color: k.text,
      fontFamily: k.fontUI,
    }}>
      {flash && (
        <Toast message={flash} onDone={() => setFlash(null)} k={k} />
      )}
      {mobileNavOpen && (
        <button
          type="button"
          className="kapsul-sidebar-backdrop is-visible"
          aria-label={t.closeMenu || 'Close menu'}
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <Sidebar />
      <main style={{
        flex: 1, display: 'flex', flexDirection: 'column',
        minWidth: 0, minHeight: 0, position: 'relative',
      }}>
        {showMobileMenuBar && (
          <div className="kapsul-mobile-menu-bar" style={{
            height: 44, padding: '0 8px', display: 'none', alignItems: 'center',
            borderBottom: `1px solid ${k.border}`, background: k.surface, flexShrink: 0,
          }}>
            <MobileMenuButton k={k} />
          </div>
        )}
        {showAppHeader && (
          <AppHeader title={headerTitleMap[activeScreen] || ''} k={k} isV2={isV2} />
        )}
        {isStudent ? (
          Object.keys(studentScreens).includes(activeScreen) ? (
            <HelperTipsProvider>
              <OnboardingGate>
                <div className="kapsul-screen" style={screenShellStyle}>
                  <ScreenErrorBoundary key={`${version}-student-${activeScreen}`} active>
                    {isStudentScreenAllowed(activeScreen, { demoMode }) ? (
                      <StudentScreen />
                    ) : (
                      <StudentHiddenScreen screenId={activeScreen} />
                    )}
                  </ScreenErrorBoundary>
                </div>
              </OnboardingGate>
            </HelperTipsProvider>
          ) : (
            <ScreenErrorBoundary key={`${version}-${role}-${activeScreen}`} active>
              <div className="kapsul-screen" style={screenShellStyle}>
                <PlaceholderScreen label={activeScreen} />
              </div>
            </ScreenErrorBoundary>
          )
        ) : (
          <ScreenErrorBoundary key={`${version}-${role}-${activeScreen}`} active>
            <div className="kapsul-screen" style={screenShellStyle}>
              <Screen />
            </div>
          </ScreenErrorBoundary>
        )}
      </main>
    </div>
  );
}
