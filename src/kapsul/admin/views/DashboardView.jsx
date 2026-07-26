import React from 'react';
import { AdminCard } from '../design/primitives.jsx';
import { KPISection } from './KPISection.jsx';
import { ActivityLineChart, DonutChart, FunnelChart } from './ActivityCharts.jsx';
import { AgentsModule } from './AgentsModule.jsx';

export const DashboardView = ({ period, selectedClass, onCreateRule }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
    <KPISection />

    <div style={{ display: 'grid', gridTemplateColumns: '1fr 260px 260px', gap: 16 }}>
      <AdminCard><ActivityLineChart /></AdminCard>
      <AdminCard><DonutChart /></AdminCard>
      <AdminCard><FunnelChart /></AdminCard>
    </div>

    <AgentsModule onActivateRule={onCreateRule} />
  </div>
);
