import { useEffect, useState } from 'react';
import {
  fetchAgentDistribution, fetchAiRules, fetchKPIs, fetchTokenUsage,
} from '../../analytics-api.js';
import {
  AdminCard, EmptyState, GhostBtn, PrimaryBtn, SectionHeader, AdminBadge, AdminIcon,
} from '../adminPrimitives.jsx';
import { PageKPI } from '../shared/PageKPI.jsx';
import { AgentsModule } from '../dashboard/AgentsModule.jsx';
import { buildConic } from '../dashboard/ActivityCharts.jsx';
import { useAdminShell } from '../AdminShellContext.jsx';
import { adminLocaleFor, useAdminTranslation } from '../../i18n/useAdminTranslation.js';

const RULE_STATUS_KEY = {
  Actif: 'active',
  Planifié: 'scheduled',
  Expiré: 'expired',
  active: 'active',
  scheduled: 'scheduled',
  expired: 'expired',
};

const RULE_STATUS_STYLE = {
  active: { color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0' },
  scheduled: { color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE' },
  expired: { color: '#6B7280', bg: '#F9FAFB', border: '#E5E7EB' },
};

function MiniDonut({ segments, total }) {
  const { t, lang } = useAdminTranslation();
  const locale = adminLocaleFor(lang);

  if (!segments?.length) {
    return <EmptyState message={t('common.empty')} />;
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <div style={{
          width: 120, height: 120, borderRadius: '50%',
          background: `conic-gradient(${buildConic(segments)})`,
        }}
        />
        <div style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
          width: 70, height: 70, borderRadius: '50%', background: '#fff',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        }}
        >
          <div style={{ fontWeight: 800, fontSize: 14, color: '#111827' }}>
            {total != null ? Number(total).toLocaleString(locale) : t('common.dash')}
          </div>
          <div style={{ fontSize: 9, color: '#9CA3AF' }}>{t('views.ia.activity.total')}</div>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
        {segments.map((a) => (
          <div key={a.label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 10, height: 10, borderRadius: 2, background: a.color, flexShrink: 0 }} />
            <span style={{ fontSize: 12, color: '#374151', flex: 1 }}>{a.label}</span>
            <span style={{ fontSize: 12, fontWeight: 700, color: a.color }}>{a.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ActiviteIAView() {
  const { t } = useAdminTranslation();
  const { openRuleModal } = useAdminShell();
  const [segments, setSegments] = useState(null);
  const [total, setTotal] = useState(null);
  const [kpis, setKpis] = useState(null);
  const [tokens, setTokens] = useState(null);

  useEffect(() => {
    Promise.all([fetchAgentDistribution(), fetchKPIs(), fetchTokenUsage()]).then(([agents, k, tok]) => {
      if (agents?.segments) {
        setSegments(agents.segments);
        setTotal(agents.total);
      }
      setKpis(k);
      setTokens(tok);
    });
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: t('views.ia.activity.kpi.messages'), value: kpis?.total_messages, icon: 'zap', iconBg: '#F5F3FF', iconColor: '#7C3AED' },
        { label: t('views.ia.activity.kpi.sessions'), value: kpis?.total_sessions, icon: 'message-square', iconBg: '#EFF6FF', iconColor: '#2563EB' },
        { label: t('views.ia.activity.kpi.tokens'), value: tokens?.tokens_used, icon: 'activity', iconBg: '#F0FDF4', iconColor: '#16A34A' },
      ]} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <AdminCard>
          <SectionHeader
            title={t('views.ia.activity.distributionTitle')}
            subtitle={t('views.ia.activity.distributionSubtitle')}
          />
          <MiniDonut segments={segments} total={total} />
        </AdminCard>
        <AdminCard>
          <SectionHeader
            title={t('views.ia.activity.insightTitle')}
            subtitle={t('views.ia.activity.insightSubtitle')}
          />
          <EmptyState
            message={t('views.ia.activity.insightEmpty')}
            action={<PrimaryBtn icon="flag" onClick={openRuleModal}>{t('views.ia.activity.createRule')}</PrimaryBtn>}
          />
        </AdminCard>
      </div>
    </div>
  );
}

export function UsageParCoursView() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <AgentsModule />
    </div>
  );
}

function StatusBadge({ status }) {
  const { t } = useAdminTranslation();
  const statusKey = RULE_STATUS_KEY[status] || 'scheduled';
  const s = RULE_STATUS_STYLE[statusKey] || RULE_STATUS_STYLE.scheduled;
  const label = status
    ? t(`views.ia.control.status.${statusKey}`)
    : t('common.dash');
  return <AdminBadge color={s.color} bg={s.bg} border={s.border} dot>{label}</AdminBadge>;
}

export function ControleModesView() {
  const { t } = useAdminTranslation();
  const { openRuleModal } = useAdminShell();
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAiRules().then((res) => {
      setRules(res?.rules || []);
      setLoading(false);
    });
  }, []);

  const columnKeys = ['course', 'mode', 'population', 'period', 'motif', 'status', 'actions'];
  const activeCount = rules.filter((r) => RULE_STATUS_KEY[r.status] === 'active' || r.status === 'Actif').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: t('views.ia.control.kpi.activeRules'), value: activeCount || t('common.dash'), icon: 'flag', iconBg: '#EFF6FF', iconColor: '#2563EB' },
        { label: t('views.ia.control.kpi.totalRules'), value: rules.length || t('common.dash'), icon: 'sliders', iconBg: '#F5F3FF', iconColor: '#7C3AED' },
      ]} />

      <AdminCard>
        <SectionHeader
          title={t('views.ia.control.title')}
          subtitle={t('views.ia.control.subtitle')}
          action={<PrimaryBtn icon="plus" onClick={openRuleModal}>{t('views.ia.control.createRule')}</PrimaryBtn>}
        />

        {loading && <EmptyState message={t('common.loading')} />}
        {!loading && rules.length === 0 && (
          <EmptyState
            message={t('views.ia.control.empty')}
            action={<PrimaryBtn icon="plus" onClick={openRuleModal}>{t('views.ia.activity.createRule')}</PrimaryBtn>}
          />
        )}

        {!loading && rules.length > 0 && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                  {columnKeys.map((h) => (
                    <th key={h} style={{
                      padding: '8px 12px', textAlign: 'left', fontSize: 11, fontWeight: 700,
                      color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap',
                    }}
                    >
                      {t(`views.ia.control.columns.${h}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rules.map((r, i) => (
                  <tr key={r.id || i} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
                    <td style={{ padding: '12px', fontWeight: 600 }}>{r.course || t('common.dash')}</td>
                    <td style={{ padding: '12px' }}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: 5,
                        background: `${r.modeColor || '#2563EB'}18`, color: r.modeColor || '#2563EB',
                        border: `1px solid ${r.modeColor || '#2563EB'}44`,
                        padding: '3px 8px', borderRadius: 9999, fontSize: 11, fontWeight: 700,
                      }}
                      >
                        <AdminIcon name="lock" size={10} color={r.modeColor || '#2563EB'} />
                        {r.mode || t('common.dash')}
                      </span>
                    </td>
                    <td style={{ padding: '12px', color: '#374151' }}>{r.population || r.pop || t('common.dash')}</td>
                    <td style={{ padding: '12px', color: '#6B7280', whiteSpace: 'nowrap' }}>{r.period || t('common.dash')}</td>
                    <td style={{ padding: '12px', color: '#6B7280', maxWidth: 200, fontStyle: 'italic', fontSize: 12 }}>{r.motif || t('common.dash')}</td>
                    <td style={{ padding: '12px' }}><StatusBadge status={r.status} /></td>
                    <td style={{ padding: '12px' }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <GhostBtn icon="edit" small disabled>{t('common.edit')}</GhostBtn>
                        <button
                          type="button"
                          style={{
                            background: '#FFFBEB', color: '#B45309', border: '1px solid #FDE68A',
                            padding: '5px 10px', borderRadius: 8, fontWeight: 600, fontSize: 11,
                            fontFamily: 'inherit', cursor: 'pointer',
                          }}
                        >
                          {t('common.disable')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>
    </div>
  );
}
