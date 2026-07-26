import React, { useState, useEffect } from 'react';
import { AdminIcon, AdminCard, SectionHeader, StatusBadge, PrimaryBtn, GhostBtn, DemoDataBadge } from '../design/primitives.jsx';
import { useAdminTranslation, translateAgent, translateRuleStatus } from '../i18n/useAdminTranslation.js';
import { createAiRule, fetchAiRules, deactivateAiRule } from '../analytics-api.js';

const RULES = [
  {
    course: 'Charge cognitive CM3',
    mode: 'Explication',
    modeColor: '#2563EB',
    popKey: 'wholeClass',
    periodKey: 'todayMorning',
    motifKey: 'autonomyActivity',
    status: 'Actif',
  },
  {
    course: 'Statistiques L3',
    mode: 'Vérification',
    modeColor: '#16A34A',
    popKey: 'wholeClass',
    periodKey: 'may20to24',
    motifKey: 'continuousAssessment',
    status: 'Planifié',
  },
  {
    course: 'Méthodologie M1',
    mode: 'Révision',
    modeColor: '#6D28D9',
    popKey: 'groupB',
    periodKey: 'untilJune18',
    motifKey: 'activePractice',
    status: 'Actif',
  },
];

const TABLE_HEADER_KEYS = ['course', 'mode', 'population', 'period', 'motif', 'status', 'actions'];

export const AIControlModule = ({ onCreateRule }) => {
  const { t } = useAdminTranslation();
  return (
    <AdminCard>
      <div style={{ position: 'relative' }}>
        <DemoDataBadge />
        <SectionHeader
          title={t('views.ia.control.title')}
          subtitle={t('views.ia.control.subtitle')}
          action={<PrimaryBtn icon="plus" onClick={onCreateRule}>{t('views.ia.control.createRule')}</PrimaryBtn>}
        />

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
              {TABLE_HEADER_KEYS.map(h => (
                <th key={h} style={{
                  padding: '8px 12px', textAlign: 'left',
                  fontSize: 11, fontWeight: 700, color: '#9CA3AF',
                  textTransform: 'uppercase', letterSpacing: '0.07em',
                  whiteSpace: 'nowrap',
                }}>{t(`views.ia.control.columns.${h}`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {RULES.map((r, i) => (
              <tr key={i} style={{
                borderBottom: '1px solid #F8FAFC',
                background: i % 2 === 0 ? '#FAFBFC' : '#fff',
              }}>
                <td style={{ padding: '12px 12px', fontWeight: 600, color: '#111827' }}>{r.course}</td>
                <td style={{ padding: '12px 12px' }}>
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: 5,
                    background: r.modeColor + '18', color: r.modeColor,
                    border: `1px solid ${r.modeColor}44`,
                    padding: '3px 8px', borderRadius: 9999, fontSize: 11, fontWeight: 700,
                  }}>
                    <AdminIcon name="lock" size={10} color={r.modeColor} /> {t('dashboard.agents.limitedMode', { mode: translateAgent(t, r.mode) })}
                  </span>
                </td>
                <td style={{ padding: '12px 12px', color: '#374151' }}>{t(`iaViews.ruleSeed.population.${r.popKey}`)}</td>
                <td style={{ padding: '12px 12px', color: '#6B7280', whiteSpace: 'nowrap' }}>
                  <AdminIcon name="clock" size={12} color="#9CA3AF" style={{ marginRight: 4 }} /> {t(`iaViews.ruleSeed.period.${r.periodKey}`)}
                </td>
                <td style={{ padding: '12px 12px', color: '#6B7280', maxWidth: 200 }}>
                  <span style={{ fontSize: 12, fontStyle: 'italic' }}>{t(`iaViews.ruleSeed.motif.${r.motifKey}`)}</span>
                </td>
                <td style={{ padding: '12px 12px' }}><StatusBadge status={r.status} /></td>
                <td style={{ padding: '12px 12px' }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <GhostBtn icon="edit" small>{t('common.modify')}</GhostBtn>
                    <button style={{
                      background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA',
                      padding: '5px 10px', borderRadius: 8, fontWeight: 600, fontSize: 11,
                      fontFamily: 'inherit', cursor: 'pointer',
                    }}>{t('common.disable')}</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </div>
    </AdminCard>
  );
};

const AGENTS = ['Explication', 'Socratique', 'Entraînement', 'Vérification', 'Révision'];
const AGENT_COLORS_MAP = {
  Explication: '#2563EB', Socratique: '#7C3AED', Entraînement: '#F97316',
  Vérification: '#16A34A', Révision: '#6D28D9',
};

const ACTION_TYPES = [
  { id: 'hide', labelKey: 'hide' },
  { id: 'disable', labelKey: 'disable' },
  { id: 'redirect', labelKey: 'redirect', recommended: true },
];

const POPULATION_KEYS = ['wholeClass', 'specificGroup', 'selectedStudents'];

export const RuleModal = ({ onClose, onSaved, templateKey = null }) => {
  const { t } = useAdminTranslation();
  const [step, setStep] = useState(1);
  const [selected, setSelected] = useState([]);
  const [actionType, setActionType] = useState('redirect');
  const [population, setPopulation] = useState('wholeClass');
  const [course, setCourse] = useState('');
  const [motif, setMotif] = useState('');
  const [saving, setSaving] = useState(false);
  const [courses, setCourses] = useState([]);
  const [ruleType, setRuleType] = useState(templateKey || 'custom');

  const toggleAgent = (a) => setSelected(s => s.includes(a) ? s.filter(x => x !== a) : [...s, a]);

  useEffect(() => {
    import('../analytics-api.js').then(({ fetchTopDocuments }) => {
      fetchTopDocuments().then((data) => {
        const items = data?.items ?? data?.documents ?? [];
        const names = new Map();
        (Array.isArray(items) ? items : []).forEach((doc) => {
          const id = doc.course_id || doc.id;
          const name = doc.display_name || doc.subject || doc.title;
          if (id) names.set(id, name || id);
        });
        const list = [...names.entries()].map(([id, name]) => ({ id, name }));
        setCourses(list);
        if (list.length && !course) setCourse(list[0].id);
      }).catch(() => {});
    });
  }, [course]);

  const TEMPLATE_MODES = {
    examMode: { rule_type: 'exam', modes: { explanation: 'disabled', socratic: 'disabled' } },
    autonomyMode: { rule_type: 'autonomy', modes: { explanation: 'limited', quota: 3 } },
    activePracticeMode: { rule_type: 'active_practice', modes: { revision: 'disabled' } },
    preExamRevision: { rule_type: 'pre_exam', modes: { socratic: 'boosted', revision: 'boosted' } },
    socraticBoost: { rule_type: 'socratic_boost', modes: { explanation: 'limited', quota: 2 } },
    antiExplanationDependency: { rule_type: 'anti_dependency', modes: { explanation: 'limited', quota: 3 } },
  };

  useEffect(() => {
    if (templateKey && TEMPLATE_MODES[templateKey]) {
      setRuleType(TEMPLATE_MODES[templateKey].rule_type);
    }
  }, [templateKey]);

  const handleActivate = async () => {
    setSaving(true);
    const tpl = TEMPLATE_MODES[templateKey] || null;
    const constrained_modes = tpl?.modes || {
      explanation: selected.includes('Explication') ? 'disabled' : undefined,
      socratic: selected.includes('Socratique') ? 'disabled' : undefined,
    };
    Object.keys(constrained_modes).forEach((k) => {
      if (constrained_modes[k] === undefined) delete constrained_modes[k];
    });
    try {
      await createAiRule({
        rule_type: ruleType,
        course_id: course || null,
        constrained_modes,
        rationale: motif || undefined,
        starts_at: new Date().toISOString(),
      });
      onSaved?.();
      onClose();
    } catch {
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const TOTAL_STEPS = 4;
  const preview = selected.length > 0
    ? t('ruleModal.previewWithMode', { mode: translateAgent(t, selected[0]) })
    : t('ruleModal.previewEmpty');

  const summaryAction = actionType === 'hide'
    ? t('ruleModal.summaryActions.hide')
    : actionType === 'disable'
      ? t('ruleModal.summaryActions.disable')
      : t('ruleModal.summaryActions.redirect');

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
    }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{
        width: 480, height: '100vh', background: '#fff',
        boxShadow: '-16px 0 60px rgba(15,23,42,.15)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid #F1F5F9', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 17, color: '#111827' }}>{t('ruleModal.title')}</div>
              <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>{t('ruleModal.subtitle')}</div>
            </div>
            <button onClick={onClose} style={{ background: '#F1F5F9', border: 'none', width: 30, height: 30, borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <AdminIcon name="x" size={14} color="#6B7280" />
            </button>
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
              <div key={i} style={{
                flex: 1, height: 3, borderRadius: 2,
                background: i < step ? '#1D4ED8' : '#E5E7EB',
                transition: 'background 300ms',
              }} />
            ))}
          </div>
          <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 5 }}>{t('common.stepOf', { current: step, total: TOTAL_STEPS })}</div>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: '20px 24px' }}>
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <ModalField label={t('ruleModal.course')}>
                <select value={course} onChange={e => setCourse(e.target.value)} style={inputStyle}>
                  <option value="">{t('ruleModal.allCourses')}</option>
                  {courses.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </ModalField>
              <ModalField label={t('ruleModal.modesToFrame')} hint={t('ruleModal.modesHint')}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {AGENTS.map(a => {
                    const on = selected.includes(a);
                    const c = AGENT_COLORS_MAP[a];
                    return (
                      <label key={a} onClick={() => toggleAgent(a)} style={{
                        display: 'flex', alignItems: 'center', gap: 10,
                        padding: '10px 12px', borderRadius: 10, cursor: 'pointer',
                        background: on ? c + '12' : '#F8FAFC',
                        border: `1px solid ${on ? c + '44' : '#E5E7EB'}`,
                        transition: 'all 150ms',
                      }}>
                        <div style={{
                          width: 16, height: 16, borderRadius: 4, flexShrink: 0,
                          background: on ? c : '#fff', border: `1.5px solid ${on ? c : '#D1D5DB'}`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          {on && <AdminIcon name="check" size={10} color="#fff" />}
                        </div>
                        <div style={{ width: 8, height: 8, borderRadius: 2, background: c, flexShrink: 0 }} />
                        <span style={{ fontSize: 13, fontWeight: on ? 600 : 500, color: on ? c : '#374151' }}>{translateAgent(t, a)}</span>
                      </label>
                    );
                  })}
                </div>
              </ModalField>
            </div>
          )}

          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <ModalField label={t('ruleModal.actionType')}>
                {ACTION_TYPES.map(opt => (
                  <label key={opt.id} onClick={() => setActionType(opt.id)} style={{
                    display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 14px',
                    borderRadius: 10, cursor: 'pointer', marginBottom: 8,
                    background: actionType === opt.id ? '#EFF6FF' : '#F8FAFC',
                    border: `1px solid ${actionType === opt.id ? '#93C5FD' : '#E5E7EB'}`,
                  }}>
                    <div style={{
                      width: 16, height: 16, borderRadius: '50%', flexShrink: 0, marginTop: 1,
                      background: actionType === opt.id ? '#1D4ED8' : '#fff',
                      border: `1.5px solid ${actionType === opt.id ? '#1D4ED8' : '#D1D5DB'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      {actionType === opt.id && <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff' }} />}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <span style={{ fontWeight: 600, fontSize: 13, color: '#111827' }}>{t(`ruleModal.actionTypes.${opt.labelKey}.label`)}</span>
                        {opt.recommended && <span style={{ fontSize: 10, background: '#DBEAFE', color: '#1D4ED8', padding: '2px 6px', borderRadius: 9999, fontWeight: 700 }}>{t('common.recommended')}</span>}
                      </div>
                      <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{t(`ruleModal.actionTypes.${opt.labelKey}.desc`)}</div>
                    </div>
                  </label>
                ))}
              </ModalField>
              <ModalField label={t('ruleModal.population')}>
                {POPULATION_KEYS.map(pKey => (
                  <label key={pKey} onClick={() => setPopulation(pKey)} style={{
                    display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px',
                    borderRadius: 10, cursor: 'pointer', marginBottom: 6,
                    background: population === pKey ? '#F0FDF4' : '#F8FAFC',
                    border: `1px solid ${population === pKey ? '#86EFAC' : '#E5E7EB'}`,
                  }}>
                    <div style={{
                      width: 16, height: 16, borderRadius: '50%', flexShrink: 0,
                      background: population === pKey ? '#16A34A' : '#fff',
                      border: `1.5px solid ${population === pKey ? '#16A34A' : '#D1D5DB'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      {population === pKey && <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff' }} />}
                    </div>
                    <span style={{ fontSize: 13, fontWeight: population === pKey ? 600 : 400, color: '#374151' }}>{t(`ruleModal.populations.${pKey === 'wholeClass' ? 'wholeClass' : pKey === 'specificGroup' ? 'specificGroup' : 'selectedStudents'}`)}</span>
                  </label>
                ))}
              </ModalField>
            </div>
          )}

          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <ModalField label={t('ruleModal.schedule.startDate')}><input type="date" defaultValue="2026-05-29" style={inputStyle} /></ModalField>
                <ModalField label={t('ruleModal.schedule.startTime')}><input type="time" defaultValue="08:00" style={inputStyle} /></ModalField>
                <ModalField label={t('ruleModal.schedule.endDate')}><input type="date" defaultValue="2026-05-29" style={inputStyle} /></ModalField>
                <ModalField label={t('ruleModal.schedule.endTime')}><input type="time" defaultValue="12:00" style={inputStyle} /></ModalField>
              </div>
              <ModalField label={t('ruleModal.motif')}>
                <textarea
                  rows={3}
                  value={motif}
                  onChange={e => setMotif(e.target.value)}
                  placeholder={t('ruleModal.motifPlaceholder')}
                  style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit' }}
                />
              </ModalField>
            </div>
          )}

          {step === 4 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ background: '#F0FDF4', border: '1px solid #86EFAC', borderRadius: 12, padding: 16 }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: '#166534', marginBottom: 10 }}>✓ {t('ruleModal.summaryTitle')}</div>
                {[
                  { k: t('ruleModal.summaryFields.course'), v: course },
                  { k: t('ruleModal.summaryFields.modes'), v: selected.map(a => translateAgent(t, a)).join(', ') || t('common.dash') },
                  { k: t('ruleModal.summaryFields.action'), v: summaryAction },
                  { k: t('ruleModal.summaryFields.population'), v: t(`ruleModal.populations.${population === 'wholeClass' ? 'wholeClass' : population}`) },
                  { k: t('ruleModal.summaryFields.motif'), v: motif || t('common.notProvided') },
                ].map(r => (
                  <div key={r.k} style={{ display: 'flex', gap: 8, fontSize: 13, marginBottom: 5 }}>
                    <span style={{ fontWeight: 600, color: '#374151', minWidth: 140 }}>{r.k}</span>
                    <span style={{ color: '#111827' }}>{r.v}</span>
                  </div>
                ))}
              </div>
              <ModalField label={t('ruleModal.previewTitle')} hint={t('ruleModal.studentPreviewHint')}>
                <div style={{ background: '#FFF7ED', border: '1px solid #FED7AA', borderLeft: '4px solid #F97316', borderRadius: 10, padding: '12px 14px', fontSize: 13, color: '#1E293B', lineHeight: 1.6, fontStyle: 'italic' }}>
                  "{preview}"
                </div>
              </ModalField>
            </div>
          )}
        </div>

        <div style={{
          padding: '14px 24px', borderTop: '1px solid #F1F5F9', flexShrink: 0,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          background: '#FAFBFC',
        }}>
          <GhostBtn onClick={onClose}>{t('common.cancel')}</GhostBtn>
          <div style={{ display: 'flex', gap: 8 }}>
            {step > 1 && (
              <GhostBtn onClick={() => setStep(s => s - 1)} icon="arrow-right">{t('common.back')}</GhostBtn>
            )}
            {step < TOTAL_STEPS
              ? <PrimaryBtn onClick={() => setStep(s => s + 1)}>{t('common.continue')} <AdminIcon name="arrow-right" size={14} color="#fff" /></PrimaryBtn>
              : (
                <>
                  <GhostBtn icon="file-text" small>{t('ruleModal.saveDraft')}</GhostBtn>
                  <PrimaryBtn icon="check" onClick={handleActivate} disabled={saving}>
                    {saving ? t('common.loading') : t('ruleModal.activateRule')}
                  </PrimaryBtn>
                </>
              )
            }
          </div>
        </div>
      </div>
    </div>
  );
};

const inputStyle = {
  width: '100%', border: '1px solid #E5E7EB', borderRadius: 10,
  padding: '9px 12px', fontSize: 13, color: '#111827',
  fontFamily: 'inherit', background: '#F8FAFC', outline: 'none',
  boxSizing: 'border-box',
};

const ModalField = ({ label, hint, children }) => (
  <div>
    <div style={{ fontWeight: 600, fontSize: 12.5, color: '#374151', marginBottom: 6 }}>{label}</div>
    {hint && <div style={{ fontSize: 11.5, color: '#9CA3AF', marginBottom: 8 }}>{hint}</div>}
    {children}
  </div>
);
