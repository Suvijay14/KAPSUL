import { AdminSidebar } from '../views/AdminSidebar.jsx';
import { AdminHeader } from '../views/AdminHeader.jsx';
import { useAdminShell } from './AdminShellContext.jsx';
import { useAdminLanguage } from '../i18n/AdminLanguageProvider.jsx';

export function AdminLayout({ activeView, onNavigate, children }) {
  const {
    period,
    setPeriod,
    selectedClass,
    setSelectedClass,
  } = useAdminShell();
  const { lang } = useAdminLanguage();

  return (
    <div
      lang={lang}
      translate="no"
      style={{
        display: 'flex', minHeight: '100vh', background: '#F8FAFC',
        fontFamily: 'Inter, system-ui, sans-serif', color: '#111827',
      }}
    >
      <AdminSidebar activeView={activeView} onNavigate={onNavigate} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <AdminHeader
          activeView={activeView}
          period={period}
          setPeriod={setPeriod}
          selectedClass={selectedClass}
          setSelectedClass={setSelectedClass}
        />
        <main style={{ flex: 1, overflow: 'auto', padding: '24px 28px 40px' }}>
          {children}
        </main>
      </div>
    </div>
  );
}
