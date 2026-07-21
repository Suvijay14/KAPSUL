import { useCallback, useEffect, useState } from 'react';
import { fetchAlerts, fetchHeatmap } from '../../analytics-api.js';
import { useAuth } from '../../../auth/AuthContext.jsx';
import { AdminFetchErrorBanner, normalizeFetchError } from '../AdminFetchErrorBanner.jsx';
import {
  AdminBadge, AdminCard, AdminIcon, EmptyState, SectionHeader,
} from '../adminPrimitives.jsx';
import { useAdminShell } from '../AdminShellContext.jsx';
import { useAdminTranslation } from '../../i18n/useAdminTranslation.js';

const CRITICAL_AMBER = '#B45309';

function heatColor(v, max) {
  if (!max) return { bg: '#F8FAFC', text: '#6B7280', border: '#E5E7EB' };
  const pct = (v / max) * 100;
  if (pct >= 75) return { bg: '#DCFCE7', text: '#166534', border: '#86EFAC' };
  if (pct >= 40) return { bg: '#FEF9C3', text: '#854D0E', border: '#FDE68A' };
  return { bg: '#FFFBEB', text: CRITICAL_AMBER, border: '#FDE68A' };
}

function ActivityHeatmap({ data }) {
  const { t } = useAdminTranslation();
  if (!data?.matrix?.length) {
    return <EmptyState message={t('common.noData')} />;
  }

  const { matrix, days, hours, max_value: maxValue } = data;

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 3 }}>
        <thead>
          <tr>
            <th style={{ width: 48, fontSize: 11, color: '#9CA3AF', fontWeight: 600 }} />
            {(hours || []).map((h) => (
              <th key={h} style={{ textAlign: 'center', fontSize: 10, color: '#9CA3AF', fontWeight: 600, padding: 2 }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, di) => (
            <tr key={days?.[di] || di}>
              <td style={{ fontSize: 11, color: '#374151', fontWeight: 600, padding: '4px 6px' }}>{days?.[di] || '—'}</td>
              {row.map((v, hi) => {
                const c = heatColor(v, maxValue);
                return (
                  <td key={hi} style={{ textAlign: 'center', padding: 2 }}>
                    <div style={{
                      background: c.bg, color: c.text, border: `1px solid ${c.border}`,
                      borderRadius: 6, padding: '6px 0', fontWeight: 700, fontSize: 11, minWidth: 32,
                    }}
                    >
                      {v || ''}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AlertCard({ alert, onAction }) {
  const border = alert.priority === 'Critique' ? CRITICAL_AMBER : (alert.borderColor || '#7C3AED');
  const iconBg = alert.iconBg || '#F5F3FF';
  const iconColor = alert.iconColor || border;

  return (
    <div style={{
      background: '#fff', border: '1px solid #F1F5F9',
      borderLeft: `4px solid ${border}`,
      borderRadius: 12, padding: '14px 16px',
      display: 'flex', alignItems: 'flex-start', gap: 12,
    }}
    >
      <div style={{
        width: 32, height: 32, borderRadius: 9, background: iconBg,
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}
      >
        <AdminIcon name={alert.icon || 'alert-triangle'} size={15} color={iconColor} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 13.5, color: '#111827', marginBottom: 4 }}>{alert.title}</div>
        <div style={{ fontSize: 12.5, color: '#6B7280', lineHeight: 1.5, marginBottom: 10 }}>{alert.body}</div>
        {alert.action && (
          <button
            type="button"
            onClick={onAction}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              background: iconBg, color: iconColor,
              border: `1px solid ${border}44`,
              padding: '6px 11px', borderRadius: 8,
              fontWeight: 600, fontSize: 12, fontFamily: 'inherit', cursor: 'pointer',
            }}
          >
            <AdminIcon name={alert.actionIcon || 'flag'} size={12} color={iconColor} />
            {alert.action}
          </button>
        )}
      </div>
    </div>
  );
}

export function HeatmapAlerts() {
  const { openRuleModal } = useAdminShell();
  const { token } = useAuth();
  const { t } = useAdminTranslation();
  const [heatmap, setHeatmap] = useState(null);
  const [alerts, setAlerts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([fetchHeatmap(), fetchAlerts()])
      .then(([hm, al]) => {
        if (cancelled) return;
        setHeatmap(hm);
        setAlerts(al?.items || al?.alerts || al?.notifications || []);
        setLoading(false);
      })
      .catch((err) => {
        if (!cancelled) {
          setHeatmap(null);
          setAlerts(null);
          setError(normalizeFetchError(err));
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const cancel = load();
    return cancel;
  }, [load, token, reloadKey]);

  const hasHeatmap = heatmap?.matrix?.some((row) => row.some((v) => v > 0));
  const hasAlerts = alerts?.length > 0;

  if (loading) {
    return <EmptyState message={t('common.loading')} />;
  }

  if (error) {
    return (
      <AdminFetchErrorBanner
        error={error}
        onRetry={() => setReloadKey((k) => k + 1)}
      />
    );
  }

  if (!hasHeatmap && !hasAlerts) {
    return null;
  }

  const alertsBadgeLabel = alerts.length === 1
    ? t('dashboard.heatmap.alertsActive', { count: alerts.length })
    : t('dashboard.heatmap.alertsActivePlural', { count: alerts.length });

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
      {hasHeatmap && (
        <AdminCard>
          <SectionHeader
            title={t('dashboard.heatmap.title')}
            subtitle={t('dashboard.heatmap.subtitle')}
          />
          <ActivityHeatmap data={heatmap} />
        </AdminCard>
      )}

      {hasAlerts && (
        <AdminCard>
          <SectionHeader
            title={t('dashboard.heatmap.alertsTitle')}
            subtitle={t('dashboard.heatmap.alertsSubtitle')}
            action={<AdminBadge color={CRITICAL_AMBER} bg="#FFFBEB" border="#FDE68A" dot>{alertsBadgeLabel}</AdminBadge>}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 12 }}>
            {alerts.map((a, i) => (
              <AlertCard
                key={a.id || i}
                alert={a}
                onAction={a.action?.includes('règle') || a.action?.includes('rule') ? openRuleModal : undefined}
              />
            ))}
          </div>
        </AdminCard>
      )}
    </div>
  );
}
