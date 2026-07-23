import React from 'react';
import { AdminCard } from '../design/primitives.jsx';
import { QuickActions, HeatmapModule, AlertsModule } from './HeatmapAlerts.jsx';
import { KPISection } from './KPISection.jsx';
import { ActivityLineChart, DonutChart, FunnelChart } from './ActivityCharts.jsx';
import { AgentsModule } from './AgentsModule.jsx';
import { AIControlModule } from './AIControlModule.jsx';

export const DashboardView = ({ period, selectedClass, onCreateRule }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
    {/* Quick actions */}
    <QuickActions onCreateRule={onCreateRule} />

    {/* KPIs */}
    <KPISection />

    {/* Activity row: line + donut + funnel */}
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 260px 260px', gap: 16 }}>
      <AdminCard><ActivityLineChart /></AdminCard>
      <AdminCard><DonutChart /></AdminCard>
      <AdminCard><FunnelChart /></AdminCard>
    </div>

    {/* Agents usage */}
    <AgentsModule onActivateRule={onCreateRule} />

    {/* Heatmap + Alerts side by side */}
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
      <HeatmapModule />
      <AlertsModule onCreateRule={onCreateRule} />
    </div>

    {/* AI Control table */}
    <AIControlModule onCreateRule={onCreateRule} />
  </div>
);
