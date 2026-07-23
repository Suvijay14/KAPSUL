import React, { useState } from 'react';
import { AdminIcon, AdminBadge, AdminCard, SectionHeader, DemoDataBadge } from '../design/primitives.jsx';
import { useAdminTranslation } from '../i18n/useAdminTranslation.js';

const NOTION_KEYS = ['intrinsicLoad', 'extrinsicLoad', 'germaneLoad', 'workingMemory', 'deepLearning'];
const GROUP_KEYS = ['groupA', 'groupB', 'groupC', 'average'];
const HEAT_DATA = [
  [82, 74, 61, 72],
  [58, 63, 49, 56],
  [76, 71, 67, 71],
  [69, 65, 52, 62],
  [73, 68, 57, 66],
];

const heatColor = (v) => {
  if (v >= 75) return { bg: '#DCFCE7', text: '#166534', border: '#86EFAC' };
  if (v >= 60) return { bg: '#FEF9C3', text: '#854D0E', border: '#FDE68A' };
  return { bg: '#FEE2E2', text: '#991B1B', border: '#FECACA' };
};

export const HeatmapModule = () => {
  const { t } = useAdminTranslation();
  const legend = [
    { labelKey: 'mastered', bg: '#DCFCE7', text: '#16A34A', border: '#86EFAC' },
    { labelKey: 'consolidating', bg: '#FEF9C3', text: '#CA8A04', border: '#FDE68A' },
    { labelKey: 'critical', bg: '#FEE2E2', text: '#DC2626', border: '#FECACA' },
  ];

  return (
    <AdminCard>
      <div style={{ position: 'relative' }}>
        <DemoDataBadge />
        <SectionHeader
          title={t('dashboard.heatmap.title')}
          subtitle={t('dashboard.heatmap.subtitle')}
          action={
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 8, fontSize: 11 }}>
                {legend.map(l => (
                  <div key={l.labelKey} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <div style={{ width: 10, height: 10, borderRadius: 3, background: l.bg, border: `1px solid ${l.border}` }} />
                    <span style={{ color: l.text, fontWeight: 600 }}>{t(`dashboard.heatmap.legend.${l.labelKey}`)}</span>
                  </div>
                ))}
              </div>
            </div>
          }
        />
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 4 }}>
          <thead>
            <tr>
              <th style={{ width: 200, textAlign: 'left', padding: '4px 8px', fontSize: 11, color: '#9CA3AF', fontWeight: 600 }}>{t('dashboard.heatmap.notionColumn')}</th>
              {GROUP_KEYS.map(g => (
                <th key={g} style={{ textAlign: 'center', padding: '4px 8px', fontSize: 11, color: '#374151', fontWeight: 700 }}>{t(`dashboard.heatmap.groups.${g}`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {NOTION_KEYS.map((n, ni) => (
              <tr key={n}>
                <td style={{ padding: '4px 8px', fontSize: 13, color: '#374151', fontWeight: 500, whiteSpace: 'nowrap' }}>{t(`dashboard.heatmap.notions.${n}`)}</td>
                {HEAT_DATA[ni].map((v, gi) => {
                  const c = heatColor(v);
                  const isAvg = gi === 3;
                  return (
                    <td key={gi} style={{ textAlign: 'center', padding: 3 }}>
                      <div style={{
                        background: c.bg, color: c.text,
                        border: `1px solid ${c.border}`,
                        borderRadius: 8, padding: '10px 0',
                        fontWeight: isAvg ? 800 : 700, fontSize: isAvg ? 14 : 13,
                        minWidth: isAvg ? 90 : 80,
                        opacity: isAvg ? 1 : 0.9,
                        outline: isAvg ? `2px solid ${c.border}` : 'none',
                      }}>
                        {v}%
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </div>
    </AdminCard>
  );
};

const ALERT_KEYS = ['notion', 'groupActivity', 'aiImbalance', 'revision'];
const ALERT_META = {
  notion: { type: 'critical', icon: 'alert-triangle', borderColor: '#DC2626', iconBg: '#FEF2F2', iconColor: '#DC2626', actionIcon: 'plus', ruleAction: false },
  groupActivity: { type: 'orange', icon: 'trending-down', borderColor: '#F97316', iconBg: '#FFF7ED', iconColor: '#F97316', actionIcon: 'users', ruleAction: false },
  aiImbalance: { type: 'purple', icon: 'zap', borderColor: '#7C3AED', iconBg: '#F5F3FF', iconColor: '#7C3AED', actionIcon: 'flag', ruleAction: true },
  revision: { type: 'yellow', icon: 'repeat', borderColor: '#EAB308', iconBg: '#FEFCE8', iconColor: '#CA8A04', actionIcon: 'calendar', ruleAction: false },
};

const AlertCard = ({ alertKey, meta, t, onAction }) => {
  const [hov, setHov] = useState(false);
  return (
    <div
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background: '#fff', border: '1px solid #F1F5F9',
        borderLeft: `4px solid ${meta.borderColor}`,
        borderRadius: 12, padding: '14px 16px',
        boxShadow: hov ? '0 4px 16px rgba(15,23,42,.08)' : '0 1px 4px rgba(15,23,42,.04)',
        transition: 'box-shadow 150ms',
        display: 'flex', alignItems: 'flex-start', gap: 12,
      }}>
      <div style={{ width: 32, height: 32, borderRadius: 9, background: meta.iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <AdminIcon name={meta.icon} size={15} color={meta.iconColor} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 13.5, color: '#111827', marginBottom: 4 }}>{t(`dashboard.alerts.items.${alertKey}.title`)}</div>
        <div style={{ fontSize: 12.5, color: '#6B7280', lineHeight: 1.5, marginBottom: 10 }}>{t(`dashboard.alerts.items.${alertKey}.body`)}</div>
        <button onClick={onAction} style={{
          display: 'inline-flex', alignItems: 'center', gap: 5,
          background: meta.iconBg, color: meta.iconColor,
          border: `1px solid ${meta.borderColor}44`,
          padding: '6px 11px', borderRadius: 8,
          fontWeight: 600, fontSize: 12, fontFamily: 'inherit', cursor: 'pointer',
        }}>
          <AdminIcon name={meta.actionIcon} size={12} color={meta.iconColor} />{t(`dashboard.alerts.items.${alertKey}.action`)}
        </button>
      </div>
    </div>
  );
};

export const AlertsModule = ({ onCreateRule }) => {
  const { t } = useAdminTranslation();
  return (
    <AdminCard>
      <div style={{ position: 'relative' }}>
        <DemoDataBadge />
        <SectionHeader
          title={t('dashboard.alerts.title')}
          subtitle={t('dashboard.alerts.subtitle')}
          action={<AdminBadge color="#DC2626" bg="#FEF2F2" border="#FECACA" dot>{t('dashboard.alerts.activeCount', { count: 4 })}</AdminBadge>}
        />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {ALERT_KEYS.map(key => (
            <AlertCard
              key={key}
              alertKey={key}
              meta={ALERT_META[key]}
              t={t}
              onAction={ALERT_META[key].ruleAction ? onCreateRule : undefined}
            />
          ))}
        </div>
      </div>
    </AdminCard>
  );
};

const QUICK_ACTION_KEYS = ['createClass', 'inviteUsers', 'exportReport', 'createRule', 'revisionSession', 'studentsNeedingSupport'];
const QUICK_ACTION_META = {
  createClass: { icon: 'graduation-cap', color: '#2563EB', ruleAction: false },
  inviteUsers: { icon: 'user-plus', color: '#0891B2', ruleAction: false },
  exportReport: { icon: 'download', color: '#16A34A', ruleAction: false },
  createRule: { icon: 'flag', color: '#7C3AED', ruleAction: true },
  revisionSession: { icon: 'repeat', color: '#6D28D9', ruleAction: false },
  studentsNeedingSupport: { icon: 'user-check', color: '#F97316', ruleAction: false },
};

export const QuickActions = ({ onCreateRule }) => {
  const { t } = useAdminTranslation();
  return (
    <AdminCard padding={16}>
      <div style={{ fontSize: 12, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>{t('dashboard.quickActions.title')}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {QUICK_ACTION_KEYS.map(key => {
          const meta = QUICK_ACTION_META[key];
          return (
            <button key={key}
              onClick={meta.ruleAction ? onCreateRule : undefined}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 7,
                background: '#F8FAFC', border: '1px solid #E5E7EB',
                padding: '8px 14px', borderRadius: 10,
                fontWeight: 500, fontSize: 12.5, color: '#374151',
                fontFamily: 'inherit', cursor: 'pointer',
                transition: 'all 150ms',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = meta.color + '12'; e.currentTarget.style.borderColor = meta.color + '44'; e.currentTarget.style.color = meta.color; }}
              onMouseLeave={e => { e.currentTarget.style.background = '#F8FAFC'; e.currentTarget.style.borderColor = '#E5E7EB'; e.currentTarget.style.color = '#374151'; }}>
              <AdminIcon name={meta.icon} size={14} color={meta.color} />
              {t(`dashboard.quickActions.${key}`)}
            </button>
          );
        })}
      </div>
    </AdminCard>
  );
};
