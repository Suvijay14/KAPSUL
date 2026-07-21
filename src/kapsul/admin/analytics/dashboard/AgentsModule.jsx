import { useEffect, useState } from 'react';
import { fetchAgentUsageByCourse } from '../../analytics-api.js';
import {
  AdminCard, AGENT_COLORS, EmptyState, GhostBtn, PrimaryBtn, SectionHeader,
} from '../adminPrimitives.jsx';
import { useAdminShell } from '../AdminShellContext.jsx';
import { useAdminTranslation } from '../../i18n/useAdminTranslation.js';

const LEGEND_AGENTS = ['Explication', 'Socratique', 'Entraînement', 'Vérification', 'Révision'];
const LEGEND_COLORS = {
  Explication: '#2563EB',
  Socratique: '#7C3AED',
  Entraînement: '#F97316',
  Vérification: '#16A34A',
  Révision: '#6D28D9',
};

function StackedBar({ segs }) {
  if (!segs?.length) return null;
  return (
    <div style={{ display: 'flex', height: 28, borderRadius: 8, overflow: 'hidden', gap: 1 }}>
      {segs.map((s, i) => (
        <div
          key={i}
          style={{
            width: `${s.pct}%`, background: s.color || AGENT_COLORS[s.agent] || '#94A3B8',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            minWidth: s.pct > 8 ? 28 : 0,
          }}
          title={`${s.agent} : ${s.pct}%`}
        >
          {s.pct >= 10 && (
            <span style={{ fontSize: 10, fontWeight: 700, color: '#fff', opacity: 0.95 }}>{s.pct}%</span>
          )}
        </div>
      ))}
    </div>
  );
}

export function AgentsModule({ compact = false }) {
  const { openRuleModal } = useAdminShell();
  const { t } = useAdminTranslation();
  const [courses, setCourses] = useState(null);
  const [insight, setInsight] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchAgentUsageByCourse().then((res) => {
      if (cancelled) return;
      setCourses(res?.courses || null);
      setInsight(res?.insight || null);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  return (
    <AdminCard>
      <SectionHeader
        title={t('dashboard.agents.title')}
        subtitle={t('dashboard.agents.subtitle')}
        action={!compact && (
          <div style={{ display: 'flex', gap: 8 }}>
            <GhostBtn icon="download" small disabled>{t('common.export')}</GhostBtn>
          </div>
        )}
      />

      <div style={{ display: 'flex', gap: 14, marginBottom: 20, flexWrap: 'wrap' }}>
        {LEGEND_AGENTS.map((agent) => (
          <div key={agent} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <div style={{ width: 10, height: 10, borderRadius: 2, background: LEGEND_COLORS[agent] }} />
            <span style={{ fontSize: 11.5, color: '#6B7280', fontWeight: 500 }}>
              {t(`dashboard.agents.legend.${agent}`, { defaultValue: agent })}
            </span>
          </div>
        ))}
      </div>

      {loading && <EmptyState message={t('common.loading')} />}

      {!loading && !courses?.length && (
        <EmptyState message={t('dashboard.agents.insufficientData')} />
      )}

      {!loading && courses?.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : '1fr auto', gap: 20 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {courses.map((c) => (
              <div key={c.name || c.id}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>{c.name}</span>
                    {c.alert && (
                      <span style={{
                        fontSize: 10, background: '#FFFBEB', color: '#B45309',
                        border: '1px solid #FDE68A', padding: '2px 6px', borderRadius: 9999, fontWeight: 700,
                      }}
                      >
                        {t('dashboard.agents.needsReview')}
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: 11, color: '#9CA3AF' }}>
                    {c.total != null ? `${c.total} ${t('common.interactions')}` : '—'}
                  </span>
                </div>
                <StackedBar segs={c.segs} />
              </div>
            ))}
          </div>

          {!compact && insight && (
            <div style={{ width: 260, flexShrink: 0 }}>
              <div style={{
                background: 'linear-gradient(135deg,#F5F3FF 0%,#EFF6FF 100%)',
                border: '1px solid #DDD6FE', borderRadius: 14, padding: 16,
                display: 'flex', flexDirection: 'column', gap: 12,
              }}
              >
                <div style={{ fontWeight: 700, fontSize: 13, color: '#4C1D95' }}>{t('dashboard.agents.insightTitle')}</div>
                <p style={{ margin: 0, fontSize: 12.5, color: '#374151', lineHeight: 1.6 }}>{insight.summary}</p>
                {insight.recommendation && (
                  <div style={{ background: '#fff', borderRadius: 10, padding: '10px 12px', border: '1px solid #E5E7EB' }}>
                    <div style={{
                      fontSize: 11, fontWeight: 700, color: '#6D28D9', marginBottom: 4,
                      textTransform: 'uppercase', letterSpacing: '0.07em',
                    }}
                    >
                      {t('dashboard.agents.recommendation')}
                    </div>
                    <p style={{ margin: 0, fontSize: 12, color: '#374151', lineHeight: 1.55 }}>{insight.recommendation}</p>
                  </div>
                )}
                <PrimaryBtn icon="flag" small onClick={openRuleModal}>{t('dashboard.agents.activateRule')}</PrimaryBtn>
              </div>
            </div>
          )}
        </div>
      )}
    </AdminCard>
  );
}
