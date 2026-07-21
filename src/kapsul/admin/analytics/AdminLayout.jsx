import { AdminSidebar } from './AdminSidebar.jsx';
import { AdminHeader } from './AdminHeader.jsx';
import { AdminShellProvider, useAdminShell } from './AdminShellContext.jsx';

function AdminLayoutInner({ activeView, onNavigate, children }) {
  const {
    period,
    setPeriod,
    selectedClass,
    setSelectedClass,
    classOptions,
    searchQuery,
    setSearchQuery,
    notificationCount,
  } = useAdminShell();

  return (
    <div
      lang="fr"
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
          classOptions={classOptions}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          notificationCount={notificationCount}
        />
        <main style={{ flex: 1, overflow: 'auto', padding: '24px 28px 40px' }}>
          {children}
        </main>
      </div>
    </div>
  );
}

export function AdminLayout({ activeView, onNavigate, children }) {
  return (
    <AdminShellProvider>
      <AdminLayoutInner activeView={activeView} onNavigate={onNavigate}>
        {children}
      </AdminLayoutInner>
    </AdminShellProvider>
  );
}
