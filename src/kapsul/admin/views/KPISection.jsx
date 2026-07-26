import React, { useState } from 'react';
import { AdminIcon, DemoDataBadge, AdminEmptyCard } from '../design/primitives.jsx';
import { useAdminTranslation } from '../i18n/useAdminTranslation.js';
import { useAdminKPIs } from '../hooks/useAdminData.js';
import { useAdminShell } from '../analytics/AdminShellContext.jsx';
import { useAdminDemoMode } from '../AdminDemoModeContext.jsx';

const KPICard = ({ data, t }) => {
  const [hov, setHov] = useState(false);
  return (
    <div
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        position: 'relative',
        background: '#fff', border: '1px solid #E5E7EB', borderRadius: 16, padding: 20,
        boxShadow: hov ? '0 8px 28px rgba(15,23,42,.08)' : '0 2px 8px rgba(15,23,42,.04)',
        transition: 'box-shadow 200ms, transform 200ms',
        transform: hov ? 'translateY(-1px)' : 'none',
        cursor: 'default',
      }}>
      {data.isDemo && <DemoDataBadge />}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{
          width: 38, height: 38, borderRadius: 10,
          background: data.bg, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <AdminIcon name={data.icon} size={18} color={data.color} />
        </div>
        {data.showDelta && (
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            fontSize: 11, fontWeight: 600, color: data.up ? '#16A34A' : '#DC2626',
            background: data.up ? '#F0FDF4' : '#FEF2F2',
            padding: '3px 7px', borderRadius: 9999,
          }}>
            {data.delta !== '—' && (
              <AdminIcon name={data.up ? 'trending-up' : 'trending-down'} size={11} color={data.up ? '#16A34A' : '#DC2626'} />
            )}
            {data.delta}
          </div>
        )}
      </div>
      <div style={{ fontWeight: 800, fontSize: 28, color: '#111827', letterSpacing: '-0.03em', lineHeight: 1, marginBottom: 4 }}>
        {data.value}
      </div>
      <div style={{ fontSize: 13, color: '#6B7280', fontWeight: 500 }}>{t(`dashboard.kpi.${data.labelKey}`)}</div>
      {data.showDelta && (
        <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>{t(`dashboard.delta.${data.deltaKey}`)}</div>
      )}
    </div>
  );
};

export const KPISection = () => {
  const { t } = useAdminTranslation();
  const { period } = useAdminShell();
  const { demoMode } = useAdminDemoMode();
  const { tiles, isEmpty } = useAdminKPIs(period);

  if (!demoMode && isEmpty) {
    return (
      <div data-tour="kpi-section">
        <AdminEmptyCard icon="bar-chart-2" message={t('emptyStates.kpi')} />
      </div>
    );
  }

  return (
    <div data-tour="kpi-section" style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: 14 }}>
      {tiles.map((d) => <KPICard key={d.labelKey} data={d} t={t} />)}
    </div>
  );
};
