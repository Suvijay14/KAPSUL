import { Component } from 'react';
import { KapsulProvider, useKapsul, SidebarV1, SidebarV2, KAPSUL_THEME, StudentDashboardScreen } from './kapsul/shell.jsx';
import { AppHeader } from './kapsul/AppHeader.jsx';
import { AuthScreen } from './kapsul/screens-auth.jsx';
import { ChatScreen } from './kapsul/screens-student.jsx';
import {
  StudioScreen, PulseScreen, StoreScreen, RagScreen, PlaceholderScreen,
  LicenseScreen, ApiKeysScreen,
} from './kapsul/screens-admin.jsx';
import { ProfessorClasses } from './kapsul/professor/ProfessorClasses.jsx';
import { ProfessorRadar } from './kapsul/professor/ProfessorRadar.jsx';
import { ProfessorToolScreen } from './kapsul/professor/ProfessorTools.jsx';
import { AdminLibrary } from './kapsul/chat-mvp/AdminLibrary.jsx';
import { StudentLibrary } from './kapsul/chat-mvp/StudentLibrary.jsx';
import { CreativeStudio } from './kapsul/student/CreativeStudio.jsx';
import { OrganiserScreen } from './kapsul/student/OrganiserScreen.jsx';
import { DevTweaks } from './DevTweaks.jsx';
import { AuthProvider } from './kapsul/auth/AuthContext.jsx';
import { AdminPanel } from './kapsul/admin/AdminPanel.jsx';

const TWEAK_DEFAULTS = {
  version: 'v1',
  role: 'student',
  lang: 'fr',
  screen: 'auth',
};

function parseHash() {
  const h = (location.hash || '').replace(/^#/, '');
  if (!h) return null;
  const parts = h.split('/');
  if (parts.length < 4) return null;
  return { version: parts[0], role: parts[1], screen: parts[2], lang: parts[3] };
}

export default function App() {
  // Admin panel — no auth required, accessible at #admin
  const hash = location.hash || '';
  if (hash === '#admin' || hash.includes('admin-panel')) {
    return <AdminPanel />;
  }

  const fromHash = parseHash();
  const initial = fromHash || TWEAK_DEFAULTS;

  return (
    <AuthProvider>
      <KapsulProvider initial={initial}>
        <AppShell />
        {import.meta.env.DEV && <DevTweaks />}
      </KapsulProvider>
    </AuthProvider>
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
  const { version, role, screen, t } = useKapsul();
  const k = KAPSUL_THEME[version];
  const isV2 = version === 'v2';

  if (screen === 'auth') {
    return (
      <div className="kapsul-screen" key={`${version}-auth`} style={{ width: '100%', height: '100%' }}>
        <AuthScreen />
      </div>
    );
  }

  const Sidebar = isV2 ? SidebarV2 : SidebarV1;
  const screens = {
    dashboard: StudentDashboardScreen,
    chat: role === 'student' ? StudentLibrary : ChatScreen,
    studio: StudioScreen,
    classes: ProfessorClasses,
    radar: ProfessorRadar,
    grader: () => <ProfessorToolScreen tool="grader" />,
    synth: () => <ProfessorToolScreen tool="synth" />,
    translator: () => <ProfessorToolScreen tool="translator" />,
    pulse: PulseScreen,
    store: StoreScreen,
    rag: role === 'admin' ? AdminLibrary : RagScreen,
    license: LicenseScreen,
    apikeys: ApiKeysScreen,
  };
  const Screen = screens[screen] || (() => <PlaceholderScreen label={screen} />);

  const headerTitleMap = {
    dashboard: t.kapsulHub,
    chat: t.aiChat,
    studio: t.studioLabel,
    classes: t.myClasses,
    radar: t.radar,
    pulse: t.pulseTitle,
    store: t.storeTitle,
    rag: t.ragTitle,
  };

  const professorFullBleed = role === 'professor' && ['studio', 'radar'].includes(screen);
  const isStaff = role === 'professor' || role === 'admin';
  const showAppHeader = !isV2 && (
    (screen !== 'pulse' && !professorFullBleed && (screen !== 'chat' || isStaff))
  );
  const screenShellStyle = {
    flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0,
  };
  const isStudent = role === 'student';

  const studentScreens = {
    dashboard: StudentDashboardScreen,
    chat: StudentLibrary,
    word: () => <CreativeStudio tool="word" />,
    ppt: () => <CreativeStudio tool="ppt" />,
    excel: () => <CreativeStudio tool="excel" />,
    todo: () => <OrganiserScreen view="todo" />,
    collab: () => <OrganiserScreen view="collab" />,
  };

  const StudentScreen = studentScreens[screen];

  return (
    <div style={{
      width: '100%', height: '100%', display: 'flex',
      background: k.bg, color: k.text,
      fontFamily: k.fontUI,
    }}>
      <Sidebar />
      <main style={{
        flex: 1, display: 'flex', flexDirection: 'column',
        minWidth: 0, minHeight: 0, position: 'relative',
      }}>
        {showAppHeader && (
          <AppHeader title={headerTitleMap[screen] || ''} k={k} isV2={isV2} />
        )}
        {isStudent ? (
          Object.keys(studentScreens).includes(screen) ? (
            <div className="kapsul-screen" style={screenShellStyle}>
              <ScreenErrorBoundary key={`${version}-student-${screen}`} active>
                <StudentScreen />
              </ScreenErrorBoundary>
            </div>
          ) : (
            <ScreenErrorBoundary key={`${version}-${role}-${screen}`} active>
              <div className="kapsul-screen" style={screenShellStyle}>
                <PlaceholderScreen label={screen} />
              </div>
            </ScreenErrorBoundary>
          )
        ) : (
          <ScreenErrorBoundary key={`${version}-${role}-${screen}`} active>
            <div className="kapsul-screen" style={screenShellStyle}>
              <Screen />
            </div>
          </ScreenErrorBoundary>
        )}
      </main>
    </div>
  );
}
