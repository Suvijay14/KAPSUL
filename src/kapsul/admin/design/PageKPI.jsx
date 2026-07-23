import React from 'react';
import { AdminCard, AdminIcon } from './primitives.jsx';

export function PageKPI({ items }) {
  return (
  <div style={{ display: 'grid', gridTemplateColumns: `repeat(${items.length}, 1fr)`, gap: 14, marginBottom: 20 }}>
    {items.map((k, i) => (
      <AdminCard key={i} padding={16} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 12, color: '#6B7280', fontWeight: 500 }}>{k.label}</span>
          <div style={{ width: 28, height: 28, borderRadius: 8, background: k.iconBg || '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <AdminIcon name={k.icon} size={13} color={k.iconColor || '#2563EB'} />
          </div>
        </div>
        <div style={{ fontSize: 26, fontWeight: 800, color: '#111827', letterSpacing: '-0.03em', lineHeight: 1 }}>{k.value}</div>
        {k.delta && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12 }}>
            <AdminIcon name={k.delta > 0 ? 'trending-up' : 'trending-down'} size={11} color={k.deltaColor || (k.delta > 0 ? '#16A34A' : '#DC2626')} />
            <span style={{ color: k.deltaColor || (k.delta > 0 ? '#16A34A' : '#DC2626'), fontWeight: 600 }}>{k.deltaLabel}</span>
          </div>
        )}
        {k.sub && <div style={{ fontSize: 11, color: '#9CA3AF' }}>{k.sub}</div>}
      </AdminCard>
    ))}
  </div>
  );
}
