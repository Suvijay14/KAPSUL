import { AdminSidebar } from './AdminSidebar.jsx';
import { AdminHeader } from './AdminHeader.jsx';

export function AdminLayout({
  activeView,
  onNavigate,
  children,
  period,
  setPeriod,
  selectedClass,
  setSelectedClass,
  classOptions,
}) {
  return (
    <div style={{
      display: 'flex', minHeight: '100vh', background: '#F8FAFC',
      fontFamily: '"DM Sans", system-ui, sans-serif', color: '#111827',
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
        />
        <main style={{ flex: 1, overflow: 'auto', padding: '24px 28px 40px' }}>
          {children}
        </main>
      </div>
    </div>
  );
}
