import React, { useState } from 'react';
import { AdminIcon } from '../design/primitives.jsx';

const KPI_DATA = [
  { label: 'Utilisateurs actifs',  value: '284',    delta: '+18%',  deltaLabel: 'vs semaine',  up: true,  icon: 'users',         color: '#2563EB', bg: '#EFF6FF' },
  { label: 'Taux d\'engagement',   value: '76%',    delta: '+9 pts', deltaLabel: 'vs mois',    up: true,  icon: 'activity',      color: '#0891B2', bg: '#ECFEFF' },
  { label: 'Progression moyenne',  value: '68%',    delta: '+12 pts',deltaLabel: 'ce semestre', up: true,  icon: 'trending-up',   color: '#16A34A', bg: '#F0FDF4' },
  { label: 'Étudiants à accompagner', value: '23',  delta: '−5',    deltaLabel: 'cette semaine',up: true, icon: 'user-check',    color: '#F97316', bg: '#FFF7ED' },
  { label: 'Interactions IA',      value: '12 480', delta: '+24%',  deltaLabel: 'vs semaine',  up: true,  icon: 'zap',           color: '#7C3AED', bg: '#F5F3FF' },
  { label: 'Documents créés',      value: '846',    delta: '+16%',  deltaLabel: 'ce mois',     up: true,  icon: 'file-text',     color: '#6D28D9', bg: '#F5F3FF' },
];

const KPICard = ({ data }) => {
  const [hov, setHov] = useState(false);
  return (
    <div
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background: '#fff', border: '1px solid #E5E7EB', borderRadius: 16, padding: 20,
        boxShadow: hov ? '0 8px 28px rgba(15,23,42,.08)' : '0 2px 8px rgba(15,23,42,.04)',
        transition: 'box-shadow 200ms, transform 200ms',
        transform: hov ? 'translateY(-1px)' : 'none',
        cursor: 'default',
      }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{
          width: 38, height: 38, borderRadius: 10,
          background: data.bg, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <AdminIcon name={data.icon} size={18} color={data.color} />
        </div>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 4,
          fontSize: 11, fontWeight: 600, color: data.up ? '#16A34A' : '#DC2626',
          background: data.up ? '#F0FDF4' : '#FEF2F2',
          padding: '3px 7px', borderRadius: 9999,
        }}>
          <AdminIcon name={data.up ? 'trending-up' : 'trending-down'} size={11} color={data.up ? '#16A34A' : '#DC2626'} />
          {data.delta}
        </div>
      </div>
      <div style={{ fontWeight: 800, fontSize: 28, color: '#111827', letterSpacing: '-0.03em', lineHeight: 1, marginBottom: 4 }}>
        {data.value}
      </div>
      <div style={{ fontSize: 13, color: '#6B7280', fontWeight: 500 }}>{data.label}</div>
      <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>{data.deltaLabel}</div>
    </div>
  );
};

export const KPISection = () => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: 14 }}>
    {KPI_DATA.map((d, i) => <KPICard key={i} data={d} />)}
  </div>
);
