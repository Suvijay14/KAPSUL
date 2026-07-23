import React from 'react';
import { AdminIcon, AdminBadge, AdminCard, SectionHeader, StatusBadge, PrimaryBtn, GhostBtn, AGENT_COLORS } from '../design/primitives.jsx';
import { PageKPI } from '../design/PageKPI.jsx';
import { useAdminTranslation, translateAgent } from '../i18n/useAdminTranslation.js';


// ── ACTIVITÉ IA ──────────────────────────────────────────────────────
const IA_BY_CLASS = [
  { class: 'L3 Cognitives',  sessions: 712, dominant: 'Explication', pct: 58 },
  { class: 'Statistiques L3', sessions: 847, dominant: 'Explication', pct: 41 },
  { class: 'M1 Méthodo',     sessions: 584, dominant: 'Entraînement', pct: 34 },
  { class: 'Neuro L3',       sessions: 621, dominant: 'Entraînement', pct: 30 },
  { class: 'Épistémo M2',    sessions: 298, dominant: 'Socratique',   pct: 44 },
];

const GLOBAL_AGENTS = [
  { agent: 'Explication',  pct: 42, color: '#2563EB' },
  { agent: 'Entraînement', pct: 26, color: '#F97316' },
  { agent: 'Révision',     pct: 15, color: '#6D28D9' },
  { agent: 'Vérification', pct: 11, color: '#16A34A' },
  { agent: 'Socratique',   pct: 6,  color: '#7C3AED' },
];


const RULE_TABLE_COLUMN_KEYS = [
  'course', 'mode', 'population', 'period', 'motif',
  'template', 'impact', 'status', 'actions',
];

const MiniDonut = ({ t }) => {
  let offset = 0;
  const r = 52, cx = 64, cy = 64, stroke = 20;
  const circ = 2 * Math.PI * r;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
      <svg width={128} height={128} viewBox="0 0 128 128">
        {GLOBAL_AGENTS.map((a, i) => {
          const dash = (a.pct / 100) * circ;
          const el = (
            <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={a.color}
              strokeWidth={stroke} strokeDasharray={`${dash} ${circ - dash}`}
              strokeDashoffset={-offset} strokeLinecap="butt"
              style={{ transform: 'rotate(-90deg)', transformOrigin: '64px 64px' }} />
          );
          offset += dash;
          return el;
        })}
        <text x={cx} y={cy-6} textAnchor="middle" style={{ fontSize: 11, fill: '#6B7280', fontFamily: 'Inter' }}>{t('views.ia.activity.total')}</text>
        <text x={cx} y={cy+10} textAnchor="middle" style={{ fontSize: 16, fontWeight: 700, fill: '#111827', fontFamily: 'Inter' }}>12 480</text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {GLOBAL_AGENTS.map(a => (
          <div key={a.agent} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 10, height: 10, borderRadius: 2, background: a.color, flexShrink: 0 }} />
            <span style={{ fontSize: 12, color: '#374151', fontWeight: 500, minWidth: 90 }}>{translateAgent(t, a.agent)}</span>
            <div style={{ flex: 1, height: 5, background: '#F1F5F9', borderRadius: 3, minWidth: 60 }}>
              <div style={{ width: `${a.pct}%`, height: '100%', background: a.color, borderRadius: 3 }} />
            </div>
            <span style={{ fontSize: 12, fontWeight: 700, color: a.color, minWidth: 28 }}>{a.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ActiviteIAView = ({ onCreateRule }) => {
  const { t } = useAdminTranslation();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: t('iaViews.activityKpi.interactions'),         value: '12 480', icon: 'zap',         iconBg: '#F5F3FF', iconColor: '#7C3AED', delta: 1, deltaLabel: '+24%' },
        { label: t('iaViews.activityKpi.sessions'),             value: '3 240',  icon: 'message-square', iconBg: '#EFF6FF', iconColor: '#2563EB', delta: 1, deltaLabel: '+18%' },
        { label: t('iaViews.activityKpi.avgDuration'),          value: '14 min', icon: 'clock',       iconBg: '#F0FDF4', iconColor: '#16A34A', sub: t('iaViews.activityKpi.perSession') },
        { label: t('iaViews.activityKpi.dominantAgent'),       value: 'Explication', icon: 'bar-chart-2', iconBg: '#EFF6FF', iconColor: '#2563EB', sub: t('iaViews.activityKpi.ofInteractions') },
        { label: t('iaViews.activityKpi.docTransformRate'),     value: '38%',    icon: 'file-text',   iconBg: '#ECFEFF', iconColor: '#0891B2', delta: 1, deltaLabel: '+6 pts' },
        { label: t('iaViews.activityKpi.avgConfidence'),        value: '91%',    icon: 'target',      iconBg: '#F0FDF4', iconColor: '#16A34A', sub: t('iaViews.activityKpi.avgAiScore') },
      ]} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Donut global */}
        <AdminCard>
          <SectionHeader title={t('views.ia.activity.distributionTitle')} subtitle={t('views.ia.activity.distributionSubtitle')} />
          <MiniDonut t={t} />
        </AdminCard>

        {/* By class */}
        <AdminCard>
          <SectionHeader title={t('iaViews.byClassTitle')} subtitle={t('iaViews.byClassSub')} action={<GhostBtn icon="download" small>{t('common.export')}</GhostBtn>} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {IA_BY_CLASS.map((c, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', background: '#F8FAFC', borderRadius: 10, border: '1px solid #F1F5F9' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 13, color: '#111827', marginBottom: 2 }}>{c.class}</div>
                  <div style={{ fontSize: 11, color: '#9CA3AF' }}>{c.sessions} {t('common.sessions')}</div>
                </div>
                <span style={{
                  fontSize: 11, padding: '3px 8px', borderRadius: 9999, fontWeight: 600,
                  background: AGENT_COLORS[c.dominant] + '18', color: AGENT_COLORS[c.dominant],
                  border: `1px solid ${AGENT_COLORS[c.dominant]}33`,
                }}>{translateAgent(t, c.dominant)} {c.pct}%</span>
                <GhostBtn icon="eye" small>{t('common.detail')}</GhostBtn>
              </div>
            ))}
          </div>
        </AdminCard>
      </div>

      {/* Insight + action */}
      <AdminCard style={{ background: 'linear-gradient(135deg,#F5F3FF 0%,#EFF6FF 100%)', border: '1px solid #DDD6FE' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: '#7C3AED', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <AdminIcon name="lightbulb" size={18} color="#fff" />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#4C1D95', marginBottom: 6 }}>{t('iaViews.globalInsightTitle')}</div>
            <p style={{ margin: 0, fontSize: 13, color: '#374151', lineHeight: 1.6 }}>
              {t('iaViews.globalInsightBody')}
            </p>
          </div>
          <PrimaryBtn icon="flag" onClick={onCreateRule}>{t('iaViews.activateRule')}</PrimaryBtn>
        </div>
      </AdminCard>
    </div>
  );
};

// ── RÈGLES PÉDAGOGIQUES ──────────────────────────────────────────────
const RULE_TEMPLATES = [
  { key: 'examMode', icon: 'clipboard-check', color: '#DC2626', bg: '#FEF2F2' },
  { key: 'autonomyMode', icon: 'compass', color: '#7C3AED', bg: '#F5F3FF' },
  { key: 'activePracticeMode', icon: 'dumbbell', color: '#F97316', bg: '#FFF7ED' },
  { key: 'preExamRevision', icon: 'repeat', color: '#6D28D9', bg: '#F5F3FF' },
  { key: 'socraticBoost', icon: 'message-square', color: '#7C3AED', bg: '#F5F3FF' },
  { key: 'antiExplanationDependency', icon: 'shield', color: '#0891B2', bg: '#ECFEFF' },
];

const ALL_RULES_EXT = [
  { course: 'Charge cognitive CM3', mode: 'Explication', modeColor: '#2563EB', popKey: 'groupA', periodKey: 'todayMorning', motifKey: 'autonomyActivity', status: 'Actif', impact: '+12 pts', templateKey: 'autonomyMode' },
  { course: 'Statistiques L3', mode: 'Vérification', modeColor: '#16A34A', popKey: 'wholeClass', periodKey: 'may20to24', motifKey: 'continuousAssessment', status: 'Planifié', impact: '—', templateKey: 'examMode' },
  { course: 'Méthodologie M1', mode: 'Révision', modeColor: '#6D28D9', popKey: 'groupB', periodKey: 'untilJune18', motifKey: 'activePractice', status: 'Actif', impact: '+8 pts', templateKey: 'activePracticeMode' },
  { course: 'Neuro L3', mode: 'Explication', modeColor: '#2563EB', popKey: 'groupC', periodKey: 'expiredMay20', motifKey: 'makeupExam', status: 'Expiré', impact: '+6 pts', templateKey: 'examMode' },
];

const ruleColumnLabel = (t, key) => {
  if (key === 'template' || key === 'impact') return t(`iaViews.columns.${key}`);
  return t(`views.ia.control.columns.${key}`);
};

export const ReglesView = ({ onCreateRule }) => {
  const { t } = useAdminTranslation();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: t('iaViews.rulesKpi.totalRules'),         value: '31',  icon: 'flag',      iconBg: '#EFF6FF', iconColor: '#2563EB', sub: t('iaViews.rulesKpi.activeCount') },
        { label: t('iaViews.rulesKpi.automaticRules'),    value: '12',  icon: 'cpu',       iconBg: '#F5F3FF', iconColor: '#7C3AED', sub: t('iaViews.rulesKpi.triggeredByAi') },
        { label: t('iaViews.rulesKpi.manualRules'),       value: '19',  icon: 'edit',      iconBg: '#ECFEFF', iconColor: '#0891B2', sub: t('iaViews.rulesKpi.createdManually') },
        { label: t('iaViews.rulesKpi.recommended'),           value: '7',   icon: 'lightbulb', iconBg: '#FFF7ED', iconColor: '#F97316', sub: t('iaViews.rulesKpi.pending') },
        { label: t('iaViews.rulesKpi.avgEngagementImpact'), value: '+11%', icon: 'trending-up', iconBg: '#F0FDF4', iconColor: '#16A34A', delta: 1, deltaLabel: '+3 pts vs mois' },
        { label: t('iaViews.rulesKpi.conflicts'),      value: '2',   icon: 'alert-triangle', iconBg: '#FEF2F2', iconColor: '#DC2626', sub: t('iaViews.rulesKpi.toResolve') },
      ]} />

      {/* Templates */}
      <AdminCard>
        <SectionHeader title={t('iaViews.templatesTitle')} subtitle={t('iaViews.templatesSub')}
          action={<PrimaryBtn icon="plus" onClick={onCreateRule}>{t('iaViews.createRule')}</PrimaryBtn>} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {RULE_TEMPLATES.map((tpl) => (
            <div key={tpl.key} style={{
              border: '1px solid #E5E7EB', borderRadius: 12, padding: '14px 16px',
              cursor: 'pointer', transition: 'all 150ms',
            }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = tpl.color; e.currentTarget.style.background = tpl.bg; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = '#E5E7EB'; e.currentTarget.style.background = '#fff'; }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <div style={{ width: 32, height: 32, borderRadius: 9, background: tpl.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <AdminIcon name={tpl.icon} size={15} color={tpl.color} />
                </div>
                <div style={{ fontWeight: 700, fontSize: 13, color: '#111827' }}>{t(`iaViews.templates.${tpl.key}`)}</div>
              </div>
              <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>{t('iaViews.limitLabel')} : <span style={{ fontWeight: 600 }}>{t(`iaViews.templateDetail.${tpl.key}.modes`)}</span></div>
              <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6 }}>{t('iaViews.targetLabel')} : <span style={{ fontWeight: 600 }}>{t(`iaViews.templateDetail.${tpl.key}.target`)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <AdminBadge color={tpl.color} bg={tpl.bg} border={tpl.color + '44'}>{t(`iaViews.templateDetail.${tpl.key}.impact`)}</AdminBadge>
                <GhostBtn small>{t('iaViews.useTemplate')}</GhostBtn>
              </div>
            </div>
          ))}
        </div>
      </AdminCard>

      {/* Active rules */}
      <AdminCard>
        <SectionHeader title={t('iaViews.rulesHistoryTitle')} subtitle={t('iaViews.rulesHistorySub')} />
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
              {RULE_TABLE_COLUMN_KEYS.map(h => (
                <th key={h} style={{ padding: '8px 10px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>{ruleColumnLabel(t, h)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ALL_RULES_EXT.map((r, i) => (
              <tr key={i} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
                <td style={{ padding: '11px 10px', fontWeight: 600, color: '#111827' }}>{r.course}</td>
                <td style={{ padding: '11px 10px' }}>
                  <span style={{ background: r.modeColor + '18', color: r.modeColor, border: `1px solid ${r.modeColor}44`, padding: '3px 8px', borderRadius: 9999, fontSize: 11, fontWeight: 700 }}>
                    <AdminIcon name="lock" size={10} color={r.modeColor} /> {translateAgent(t, r.mode)}
                  </span>
                </td>
                <td style={{ padding: '11px 10px', color: '#6B7280' }}>{t(`iaViews.ruleSeed.population.${r.popKey}`)}</td>
                <td style={{ padding: '11px 10px', color: '#9CA3AF', fontSize: 12 }}>{t(`iaViews.ruleSeed.period.${r.periodKey}`)}</td>
                <td style={{ padding: '11px 10px', color: '#6B7280', fontStyle: 'italic', fontSize: 12 }}>{t(`iaViews.ruleSeed.motif.${r.motifKey}`)}</td>
                <td style={{ padding: '11px 10px' }}><AdminBadge color="#7C3AED" bg="#F5F3FF" border="#DDD6FE">{t(`iaViews.templates.${r.templateKey}`)}</AdminBadge></td>
                <td style={{ padding: '11px 10px', fontWeight: 700, color: r.impact !== '—' ? '#16A34A' : '#9CA3AF' }}>{r.impact}</td>
                <td style={{ padding: '11px 10px' }}><StatusBadge status={r.status} /></td>
                <td style={{ padding: '11px 10px' }}>
                  <div style={{ display: 'flex', gap: 5 }}>
                    <GhostBtn icon="edit" small>{t('common.modify')}</GhostBtn>
                    {r.status !== 'Expiré' && <button style={{ background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA', padding: '5px 10px', borderRadius: 8, fontWeight: 600, fontSize: 11, fontFamily: 'inherit', cursor: 'pointer' }}>{t('common.disable')}</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminCard>
    </div>
  );
};
