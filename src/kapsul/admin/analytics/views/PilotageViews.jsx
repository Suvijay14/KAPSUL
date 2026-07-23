import { useEffect, useState } from 'react';
import { fetchAlerts, fetchKPIs } from '../../analytics-api.js';
import {
  AdminBadge, AdminCard, AdminIcon, EmptyState, GhostBtn, PrimaryBtn, SectionHeader,
} from '../adminPrimitives.jsx';
import { PageKPI } from '../shared/PageKPI.jsx';
import { useAdminShell } from '../AdminShellContext.jsx';
import { useAdminTranslation } from '../../i18n/useAdminTranslation.js';

const CRITICAL_AMBER = '#B45309';

const PRIORITY_STYLES = {
  Critique: { color: CRITICAL_AMBER, bg: '#FFFBEB', border: '#FDE68A', filterKey: 'critical' },
  Important: { color: '#F97316', bg: '#FFF7ED', border: '#FED7AA', filterKey: 'important' },
  'À surveiller': { color: '#CA8A04', bg: '#FEFCE8', border: '#FDE68A', filterKey: 'watch' },
  Résolu: { color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0', filterKey: 'resolved' },
};

const FILTER_KEYS = ['all', 'critical', 'important', 'watch', 'resolved'];

const FILTER_TO_API = {
  all: null,
  critical: 'Critique',
  important: 'Important',
  watch: 'À surveiller',
  resolved: 'Résolu',
};

const REPORT_TEMPLATE_KEYS = ['class', 'student', 'aiActivity', 'progression', 'evaluations', 'agentsByCourse'];
const REPORT_META = {
  class: { icon: 'graduation-cap', color: '#2563EB', bg: '#EFF6FF' },
  student: { icon: 'user-check', color: '#16A34A', bg: '#F0FDF4' },
  aiActivity: { icon: 'activity', color: '#7C3AED', bg: '#F5F3FF' },
  progression: { icon: 'trending-up', color: '#0891B2', bg: '#ECFEFF' },
  evaluations: { icon: 'clipboard-check', color: '#F97316', bg: '#FFF7ED' },
  agentsByCourse: { icon: 'pie-chart', color: '#6D28D9', bg: '#F5F3FF' },
};

export function AlertesView() {
  const { openRuleModal } = useAdminShell();
  const { t } = useAdminTranslation();
  const [alerts, setAlerts] = useState([]);
  const [kpis, setKpis] = useState(null);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchAlerts(), fetchKPIs()]).then(([al, k]) => {
      if (cancelled) return;
      setAlerts(al?.alerts || []);
      setKpis(k);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  const apiFilter = FILTER_TO_API[filter];
  const shown = apiFilter == null
    ? alerts
    : alerts.filter((a) => a.priority === apiFilter);

  const kpiItems = [
    { label: t('views.pilotage.alerts.activeAlerts'), value: alerts.length || '—', icon: 'alert-circle', iconBg: '#FFFBEB', iconColor: CRITICAL_AMBER },
    { label: t('views.pilotage.alerts.totalSessions'), value: kpis?.total_sessions, icon: 'activity', iconBg: '#EFF6FF', iconColor: '#2563EB' },
    { label: t('views.pilotage.alerts.messagesExchanged'), value: kpis?.total_messages, icon: 'message-square', iconBg: '#F5F3FF', iconColor: '#7C3AED' },
    { label: t('views.pilotage.alerts.indexedDocuments'), value: kpis?.indexed_documents, icon: 'file-text', iconBg: '#F0FDF4', iconColor: '#16A34A' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={kpiItems} />

      <AdminCard>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16, color: '#111827' }}>{t('views.pilotage.alerts.allAlerts')}</div>
            <div style={{ fontSize: 13, color: '#6B7280', marginTop: 2 }}>{t('views.pilotage.alerts.subtitle')}</div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 4, background: '#F1F5F9', borderRadius: 10, padding: 4 }}>
              {FILTER_KEYS.map((f) => {
                const apiVal = FILTER_TO_API[f];
                const p = apiVal ? PRIORITY_STYLES[apiVal] : null;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    style={{
                      padding: '5px 12px', borderRadius: 8, border: 'none', cursor: 'pointer',
                      fontFamily: 'inherit', fontWeight: 600, fontSize: 12,
                      background: filter === f ? (p?.bg || '#fff') : 'transparent',
                      color: filter === f ? (p?.color || '#1D4ED8') : '#6B7280',
                    }}
                  >
                    {t(`views.pilotage.alerts.filters.${f}`)}
                  </button>
                );
              })}
            </div>
            <GhostBtn icon="download" small disabled>{t('common.export')}</GhostBtn>
          </div>
        </div>

        {loading && <EmptyState message={t('common.loading')} />}

        {!loading && shown.length === 0 && (
          <EmptyState message={t('common.noData')} />
        )}

        {!loading && shown.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {shown.map((a, i) => {
              const p = PRIORITY_STYLES[a.priority] || PRIORITY_STYLES['À surveiller'];
              const priorityLabel = p.filterKey
                ? t(`views.pilotage.alerts.filters.${p.filterKey}`)
                : a.priority;
              return (
                <div
                  key={a.id || i}
                  style={{
                    display: 'flex', alignItems: 'flex-start', gap: 14,
                    background: '#FAFBFC', border: '1px solid #F1F5F9',
                    borderLeft: `4px solid ${a.border || p.color}`,
                    borderRadius: 12, padding: '14px 16px',
                    opacity: a.priority === 'Résolu' ? 0.65 : 1,
                  }}
                >
                  <div style={{
                    width: 34, height: 34, borderRadius: 10,
                    background: a.iconBg || p.bg,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  }}
                  >
                    <AdminIcon name={a.icon || 'alert-triangle'} size={16} color={a.iconColor || p.color} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                      <span style={{ fontWeight: 700, fontSize: 14, color: '#111827' }}>{a.title}</span>
                      {a.priority && <AdminBadge color={p.color} bg={p.bg} border={p.border} dot>{priorityLabel}</AdminBadge>}
                    </div>
                    <div style={{ fontSize: 13, color: '#6B7280', lineHeight: 1.55, marginBottom: 10 }}>{a.body}</div>
                    {a.priority !== 'Résolu' && a.action && (
                      <button
                        type="button"
                        onClick={a.action?.includes('règle') || a.action?.includes('rule') ? openRuleModal : undefined}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 5,
                          background: p.bg, color: p.color,
                          border: `1px solid ${p.border}`,
                          padding: '5px 10px', borderRadius: 8,
                          fontWeight: 600, fontSize: 12, fontFamily: 'inherit', cursor: 'pointer',
                        }}
                      >
                        <AdminIcon name={a.actionIcon || 'flag'} size={11} color={p.color} />
                        {a.action}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AdminCard>
    </div>
  );
}

export function RapportsView() {
  const { t } = useAdminTranslation();
  const [recent, setRecent] = useState([]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: t('views.pilotage.reports.templatesAvailable'), value: REPORT_TEMPLATE_KEYS.length, icon: 'file-text', iconBg: '#EFF6FF', iconColor: '#2563EB' },
        { label: t('views.pilotage.reports.reportsGenerated'), value: recent.length || '—', icon: 'download', iconBg: '#F5F3FF', iconColor: '#7C3AED' },
      ]} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 16 }}>
        <AdminCard>
          <SectionHeader
            title={t('views.pilotage.reports.templatesTitle')}
            subtitle={t('views.pilotage.reports.templatesSub')}
            action={<PrimaryBtn icon="plus" disabled>{t('views.pilotage.reports.customReport')}</PrimaryBtn>}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {REPORT_TEMPLATE_KEYS.map((key) => {
              const meta = REPORT_META[key];
              return (
                <div
                  key={key}
                  style={{
                    border: '1px solid #E5E7EB', borderRadius: 12, padding: '14px 16px',
                    display: 'flex', gap: 12, alignItems: 'flex-start',
                  }}
                >
                  <div style={{
                    width: 34, height: 34, borderRadius: 9, background: meta.bg,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  }}
                  >
                    <AdminIcon name={meta.icon} size={16} color={meta.color} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13, color: '#111827', marginBottom: 3 }}>
                      {t(`views.pilotage.reports.items.${key}.name`)}
                    </div>
                    <div style={{ fontSize: 12, color: '#6B7280', lineHeight: 1.5 }}>
                      {t(`views.pilotage.reports.items.${key}.desc`)}
                    </div>
                    <GhostBtn small disabled style={{ marginTop: 8 }}>{t('common.generate')}</GhostBtn>
                  </div>
                </div>
              );
            })}
          </div>
        </AdminCard>

        <AdminCard>
          <SectionHeader title={t('views.pilotage.reports.recentTitle')} subtitle="" />
          {recent.length === 0 ? (
            <EmptyState message={t('common.noData')} />
          ) : (
            recent.map((r) => (
              <div key={r.name}>{r.name}</div>
            ))
          )}
        </AdminCard>
      </div>
    </div>
  );
}
