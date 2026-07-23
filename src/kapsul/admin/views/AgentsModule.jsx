import React from 'react';
import { AdminIcon, AdminCard, SectionHeader, PrimaryBtn, GhostBtn, DemoDataBadge } from '../design/primitives.jsx';
import { useAdminTranslation, translateAgent } from '../i18n/useAdminTranslation.js';

const COURSES = [
  { name: 'Charge cognitive CM3', segs: [
    { agent: 'Explication', pct: 58, color: '#2563EB' },
    { agent: 'Entraînement', pct: 18, color: '#F97316' },
    { agent: 'Révision', pct: 12, color: '#6D28D9' },
    { agent: 'Vérification', pct: 7, color: '#16A34A' },
    { agent: 'Socratique', pct: 5, color: '#7C3AED' },
  ], alert: true },
  { name: 'Neurosciences L3', segs: [
    { agent: 'Explication', pct: 34, color: '#2563EB' },
    { agent: 'Entraînement', pct: 30, color: '#F97316' },
    { agent: 'Vérification', pct: 18, color: '#16A34A' },
    { agent: 'Révision', pct: 12, color: '#6D28D9' },
    { agent: 'Socratique', pct: 6, color: '#7C3AED' },
  ]},
  { name: 'Méthodologie M1', segs: [
    { agent: 'Explication', pct: 28, color: '#2563EB' },
    { agent: 'Vérification', pct: 25, color: '#16A34A' },
    { agent: 'Entraînement', pct: 22, color: '#F97316' },
    { agent: 'Révision', pct: 19, color: '#6D28D9' },
    { agent: 'Socratique', pct: 6, color: '#7C3AED' },
  ]},
  { name: 'Statistiques L3', segs: [
    { agent: 'Explication', pct: 41, color: '#2563EB' },
    { agent: 'Entraînement', pct: 35, color: '#F97316' },
    { agent: 'Vérification', pct: 11, color: '#16A34A' },
    { agent: 'Révision', pct: 8, color: '#6D28D9' },
    { agent: 'Socratique', pct: 5, color: '#7C3AED' },
  ]},
];

const LEGEND_AGENTS = ['Explication', 'Socratique', 'Entraînement', 'Vérification', 'Révision'];

const AGENT_COLORS_MAP = {
  Explication: '#2563EB',
  Socratique: '#7C3AED',
  Entraînement: '#F97316',
  Vérification: '#16A34A',
  Révision: '#6D28D9',
};

const StackedBar = ({ segs, t }) => (
  <div style={{ display: 'flex', height: 28, borderRadius: 8, overflow: 'hidden', gap: 1 }}>
    {segs.map((s, i) => (
      <div key={i} style={{
        width: `${s.pct}%`, background: s.color, position: 'relative',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'opacity 150ms',
        minWidth: s.pct > 8 ? 28 : 0,
      }} title={`${translateAgent(t, s.agent)} : ${s.pct}%`}>
        {s.pct >= 10 && (
          <span style={{ fontSize: 10, fontWeight: 700, color: '#fff', opacity: 0.95 }}>{s.pct}%</span>
        )}
      </div>
    ))}
  </div>
);

export const AgentsModule = ({ onActivateRule }) => {
  const { t } = useAdminTranslation();
  const totalInteractions = (segs) => segs.reduce((a, b) => a + b.pct, 0);

  return (
    <AdminCard>
      <div style={{ position: 'relative' }}>
        <DemoDataBadge />
        <SectionHeader
          title={t('dashboard.agents.title')}
          subtitle={t('dashboard.agents.subtitle')}
          action={
            <div style={{ display: 'flex', gap: 8 }}>
              <GhostBtn icon="download" small>{t('common.export')}</GhostBtn>
              <GhostBtn icon="eye" small>{t('common.detail')}</GhostBtn>
            </div>
          }
        />

      <div style={{ display: 'flex', gap: 14, marginBottom: 20, flexWrap: 'wrap' }}>
        {LEGEND_AGENTS.map(agent => (
          <div key={agent} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <div style={{ width: 10, height: 10, borderRadius: 2, background: AGENT_COLORS_MAP[agent] }} />
            <span style={{ fontSize: 11.5, color: '#6B7280', fontWeight: 500 }}>{translateAgent(t, agent)}</span>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 20 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {COURSES.map((c, i) => (
            <div key={i}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>{c.name}</span>
                  {c.alert && (
                    <span style={{ fontSize: 10, background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA', padding: '2px 6px', borderRadius: 9999, fontWeight: 700 }}>
                      {t('dashboard.agents.toAnalyze')}
                    </span>
                  )}
                </div>
                <span style={{ fontSize: 11, color: '#9CA3AF' }}>
                  {t('dashboard.agents.interactionsCount', { count: totalInteractions(c.segs) })}
                </span>
              </div>
              <StackedBar segs={c.segs} t={t} />
            </div>
          ))}
        </div>

        <div style={{ width: 260, flexShrink: 0 }}>
          <div style={{
            background: 'linear-gradient(135deg,#F5F3FF 0%,#EFF6FF 100%)',
            border: '1px solid #DDD6FE', borderRadius: 14, padding: 16, height: '100%',
            display: 'flex', flexDirection: 'column', gap: 12,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: '#7C3AED', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <AdminIcon name="lightbulb" size={14} color="#fff" />
              </div>
              <span style={{ fontWeight: 700, fontSize: 13, color: '#4C1D95' }}>{t('dashboard.agents.insightTitle')}</span>
            </div>
            <p style={{ margin: 0, fontSize: 12.5, color: '#374151', lineHeight: 1.6 }}>
              {t('dashboard.agents.insightBody', {
                course: 'Charge cognitive CM3',
                explanationPct: 58,
                verificationPct: 7,
              })}
            </p>
            <div style={{ background: '#fff', borderRadius: 10, padding: '10px 12px', border: '1px solid #E5E7EB' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#6D28D9', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.07em' }}>{t('dashboard.agents.recommendationTitle')}</div>
              <p style={{ margin: 0, fontSize: 12, color: '#374151', lineHeight: 1.55 }}>
                {t('dashboard.agents.insightRecommendation')}
              </p>
            </div>
            <div style={{ background: '#fff', borderRadius: 10, padding: '10px 12px', border: '1px solid #E5E7EB' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#6B7280', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.07em' }}>{t('dashboard.agents.estimatedImpact')}</div>
              {[
                { agent: 'Explication', before: 58, after: 31, color: '#2563EB' },
                { agent: 'Entraînement', before: 18, after: 36, color: '#F97316' },
                { agent: 'Vérification', before: 7, after: 21, color: '#16A34A' },
              ].map(row => (
                <div key={row.agent} style={{ marginBottom: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#6B7280', marginBottom: 2 }}>
                    <span>{translateAgent(t, row.agent)}</span>
                    <span style={{ color: row.after > row.before ? '#16A34A' : '#DC2626', fontWeight: 700 }}>
                      {row.before}% → {row.after}%
                    </span>
                  </div>
                  <div style={{ height: 5, borderRadius: 3, background: '#F1F5F9', display: 'flex', gap: 2 }}>
                    <div style={{ width: `${row.before}%`, background: row.color, opacity: 0.35, borderRadius: 3 }} />
                  </div>
                  <div style={{ height: 5, borderRadius: 3, background: '#F1F5F9', marginTop: 2 }}>
                    <div style={{ width: `${row.after}%`, background: row.color, borderRadius: 3 }} />
                  </div>
                </div>
              ))}
              <p style={{ margin: '8px 0 0', fontSize: 11, color: '#16A34A', fontWeight: 600 }}>
                {t('dashboard.agents.estimatedProgress')}
              </p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <PrimaryBtn icon="flag" small onClick={onActivateRule}>{t('dashboard.agents.activateRecommendedRule')}</PrimaryBtn>
              <GhostBtn icon="eye" small>{t('dashboard.agents.viewCourseDetail')}</GhostBtn>
            </div>
          </div>
        </div>
      </div>
      </div>
    </AdminCard>
  );
};
