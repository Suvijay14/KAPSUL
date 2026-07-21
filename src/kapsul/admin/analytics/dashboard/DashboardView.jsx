import { QuickActions } from './QuickActions.jsx';
import { KPISection } from './KPISection.jsx';
import { ActivityCharts } from './ActivityCharts.jsx';
import { AgentsModule } from './AgentsModule.jsx';
import { HeatmapAlerts } from './HeatmapAlerts.jsx';

export function DashboardView() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <QuickActions />
      <KPISection />
      <ActivityCharts />
      <AgentsModule />
      <HeatmapAlerts />
    </div>
  );
}
