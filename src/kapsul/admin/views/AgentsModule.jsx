import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AdminIcon, AdminCard, SectionHeader, GhostBtn, DemoDataBadge, AdminEmptyCard } from '../design/primitives.jsx';
import { useAdminTranslation, translateAgent } from '../i18n/useAdminTranslation.js';
import { useAdminShell } from '../analytics/AdminShellContext.jsx';
import { useAdminDemoMode } from '../AdminDemoModeContext.jsx';
import { fetchAgentUsageByCourse } from '../analytics-api.js';

const DEMO_COURSES = [
  { name: 'Charge cognitive CM3 (demo)', isDemo: true, segs: [
    { agent: 'Explication', pct: 58, color: '#2563EB' },
    { agent: 'Entraînement', pct: 18, color: '#F97316' },
    { agent: 'Révision', pct: 12, color: '#6D28D9' },
    { agent: 'Vérification', pct: 7, color: '#16A34A' },
    { agent: 'Socratique', pct: 5, color: '#7C3AED' },
  ], alert: true },
  { name: 'Neurosciences L3 (demo)', isDemo: true, segs: [
    { agent: 'Explication', pct: 34, color: '#2563EB' },
    { agent: 'Entraînement', pct: 30, color: '#F97316' },
    { agent: 'Vérification', pct: 18, color: '#16A34A' },
    { agent: 'Révision', pct: 12, color: '#6D28D9' },
    { agent: 'Socratique', pct: 6, color: '#7C3AED' },
  ]},
  { name: 'Méthodologie M1 (demo)', isDemo: true, segs: [
    { agent: 'Explication', pct: 28, color: '#2563EB' },
    { agent: 'Vérification', pct: 25, color: '#16A34A' },
    { agent: 'Entraînement', pct: 22, color: '#F97316' },
    { agent: 'Révision', pct: 19, color: '#6D28D9' },
    { agent: 'Socratique', pct: 6, color: '#7C3AED' },
  ]},
  { name: 'Statistiques L3 (demo)', isDemo: true, segs: [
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

const MODE_COLOR = {
  Explication: '#2563EB',
  Socratique: '#7C3AED',
  Entraînement: '#F97316',
  Vérification: '#16A34A',
  Révision: '#6D28D9',
};

function mapApiCourse(row) {
  const segs = (row.segments || [])
    .filter((s) => s.pct > 0)
    .map((s) => ({
      agent: s.mode,
      pct: Math.round(s.pct),
      color: MODE_COLOR[s.mode] || '#6B7280',
    }));
  return {
    courseId: row.course_id,
    name: row.name || row.course_id,
    isDemo: false,
    segs,
    totalInteractions: row.total || 0,
  };
}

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
  const { period } = useAdminShell();
  const { demoMode } = useAdminDemoMode();
  const [searchParams] = useSearchParams();
  const courseFilter = searchParams.get('course') || '';
  const [apiCourses, setApiCourses] = useState([]);
  const [loading, setLoading] = useState(!demoMode);

  useEffect(() => {
    if (demoMode) {
      setApiCourses([]);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    fetchAgentUsageByCourse(period)
      .then((data) => {
        if (cancelled) return;
        const mapped = (data?.courses || [])
          .map(mapApiCourse)
          .filter((c) => c.totalInteractions > 0);
        setApiCourses(mapped);
      })
      .catch(() => {
        if (!cancelled) setApiCourses([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [period, demoMode]);

  const courses = useMemo(() => {
    const source = demoMode ? DEMO_COURSES : apiCourses;
    if (!courseFilter) return source;
    return source.filter((c) => (
      c.courseId === courseFilter
      || c.name.toLowerCase().includes(courseFilter.toLowerCase())
    ));
  }, [demoMode, apiCourses, courseFilter]);

  const showDemoBadge = demoMode;

  const interactionLabel = (course) => {
    if (course.isDemo) {
      const sum = course.segs.reduce((a, b) => a + b.pct, 0);
      return t('dashboard.agents.interactionsDemo', { count: sum });
    }
    return t('dashboard.agents.interactionsCount', { count: course.totalInteractions });
  };

  return (
    <AdminCard>
      <div style={{ position: 'relative' }}>
        {showDemoBadge && <DemoDataBadge />}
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

        {!demoMode && !loading && courses.length === 0 ? (
          <AdminEmptyCard icon="pie-chart" message={t('emptyStates.agentsModule')} />
        ) : (
          <>
            <div style={{ display: 'flex', gap: 14, marginBottom: 20, flexWrap: 'wrap' }}>
              {LEGEND_AGENTS.map((agent) => (
                <div key={agent} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div style={{ width: 10, height: 10, borderRadius: 2, background: AGENT_COLORS_MAP[agent] }} />
                  <span style={{ fontSize: 11.5, color: '#6B7280', fontWeight: 500 }}>{translateAgent(t, agent)}</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {loading && (
                <div style={{ fontSize: 13, color: '#9CA3AF', padding: '8px 0' }}>{t('common.loading')}</div>
              )}
              {!loading && courses.map((c, i) => (
                <div key={c.courseId || c.name || i}>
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
                      {interactionLabel(c)}
                    </span>
                  </div>
                  <StackedBar segs={c.segs} t={t} />
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </AdminCard>
  );
};
