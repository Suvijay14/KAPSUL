import { useMemo, useState } from 'react';
import { AdminIcon, GhostBtn, PrimaryBtn } from '../adminPrimitives.jsx';
import { useAdminTranslation } from '../../i18n/useAdminTranslation.js';

const AGENT_KEYS = ['Explication', 'Socratique', 'Entraînement', 'Vérification', 'Révision'];
const AGENT_COLORS_MAP = {
  Explication: '#2563EB',
  Socratique: '#7C3AED',
  Entraînement: '#F97316',
  Vérification: '#16A34A',
  Révision: '#6D28D9',
};

const ACTION_TYPE_KEYS = ['hide', 'disable', 'redirect'];
const POPULATION_KEYS = ['wholeClass', 'specificGroup', 'selectedStudents'];

const inputStyle = {
  width: '100%', border: '1px solid #E5E7EB', borderRadius: 10,
  padding: '9px 12px', fontSize: 13, color: '#111827',
  fontFamily: 'inherit', background: '#F8FAFC', outline: 'none',
  boxSizing: 'border-box',
};

function ModalField({ label, hint, children }) {
  return (
    <div>
      <div style={{ fontWeight: 600, fontSize: 12.5, color: '#374151', marginBottom: 6 }}>{label}</div>
      {hint && <div style={{ fontSize: 11.5, color: '#9CA3AF', marginBottom: 8 }}>{hint}</div>}
      {children}
    </div>
  );
}

export function RuleModal({ onClose, courses = [] }) {
  const { t } = useAdminTranslation();
  const [step, setStep] = useState(1);
  const [selected, setSelected] = useState([]);
  const [actionType, setActionType] = useState('redirect');
  const [population, setPopulation] = useState('wholeClass');
  const [course, setCourse] = useState('');
  const [motif, setMotif] = useState('');

  const toggleAgent = (a) => setSelected((s) => (s.includes(a) ? s.filter((x) => x !== a) : [...s, a]));
  const TOTAL_STEPS = 4;

  const preview = useMemo(() => {
    if (selected.length === 0) return t('ruleModal.previewEmpty');
    return t('ruleModal.previewWithMode', { mode: t(`agents.${selected[0]}`) });
  }, [selected, t]);

  const summaryAction = t(`ruleModal.summaryActions.${actionType}`);

  const summaryRows = [
    { key: 'course', value: course || t('common.dash') },
    { key: 'modes', value: selected.map((a) => t(`agents.${a}`)).join(', ') || t('common.dash') },
    { key: 'action', value: summaryAction },
    { key: 'population', value: t(`ruleModal.populations.${population}`) },
    { key: 'motif', value: motif || t('common.notProvided') },
  ];

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 100,
        background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'flex-end',
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="presentation"
    >
      <div style={{
        width: 480, height: '100vh', background: '#fff',
        boxShadow: '-16px 0 60px rgba(15,23,42,.15)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}
      >
        <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid #F1F5F9', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 17, color: '#111827' }}>{t('ruleModal.title')}</div>
              <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>{t('ruleModal.subtitle')}</div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close')}
              style={{
                background: '#F1F5F9', border: 'none', width: 30, height: 30,
                borderRadius: '50%', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              <AdminIcon name="x" size={14} color="#6B7280" />
            </button>
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
              <div
                key={i}
                style={{
                  flex: 1, height: 3, borderRadius: 2,
                  background: i < step ? '#1D4ED8' : '#E5E7EB',
                  transition: 'background 300ms',
                }}
              />
            ))}
          </div>
          <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 5 }}>
            {t('common.stepOf', { current: step, total: TOTAL_STEPS })}
          </div>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: '20px 24px' }}>
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <ModalField label={t('ruleModal.course')}>
                <select
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  style={inputStyle}
                >
                  <option value="">{t('common.selectPlaceholder')}</option>
                  {courses.map((c) => (
                    <option key={c.id || c.name} value={c.name || c.id}>{c.name || c.id}</option>
                  ))}
                </select>
              </ModalField>
              <ModalField label={t('ruleModal.modesToFrame')} hint={t('ruleModal.modesHint')}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {AGENT_KEYS.map((a) => {
                    const on = selected.includes(a);
                    const c = AGENT_COLORS_MAP[a];
                    return (
                      <button
                        key={a}
                        type="button"
                        onClick={() => toggleAgent(a)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          padding: '10px 12px', borderRadius: 10, cursor: 'pointer',
                          background: on ? `${c}12` : '#F8FAFC',
                          border: `1px solid ${on ? `${c}44` : '#E5E7EB'}`,
                          fontFamily: 'inherit', textAlign: 'left',
                        }}
                      >
                        <div style={{
                          width: 16, height: 16, borderRadius: 4, flexShrink: 0,
                          background: on ? c : '#fff', border: `1.5px solid ${on ? c : '#D1D5DB'}`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}
                        >
                          {on && <AdminIcon name="check" size={10} color="#fff" />}
                        </div>
                        <div style={{ width: 8, height: 8, borderRadius: 2, background: c, flexShrink: 0 }} />
                        <span style={{ fontSize: 13, fontWeight: on ? 600 : 500, color: on ? c : '#374151' }}>{t(`agents.${a}`)}</span>
                      </button>
                    );
                  })}
                </div>
              </ModalField>
            </div>
          )}

          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <ModalField label={t('ruleModal.actionType')}>
                {ACTION_TYPE_KEYS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActionType(id)}
                    style={{
                      display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 14px',
                      borderRadius: 10, cursor: 'pointer', marginBottom: 8, width: '100%',
                      background: actionType === id ? '#EFF6FF' : '#F8FAFC',
                      border: `1px solid ${actionType === id ? '#93C5FD' : '#E5E7EB'}`,
                      fontFamily: 'inherit', textAlign: 'left',
                    }}
                  >
                    <div style={{
                      width: 16, height: 16, borderRadius: '50%', flexShrink: 0, marginTop: 1,
                      background: actionType === id ? '#1D4ED8' : '#fff',
                      border: `1.5px solid ${actionType === id ? '#1D4ED8' : '#D1D5DB'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                    >
                      {actionType === id && <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff' }} />}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <span style={{ fontWeight: 600, fontSize: 13, color: '#111827' }}>{t(`ruleModal.actionTypes.${id}.label`)}</span>
                        {id === 'redirect' && (
                          <span style={{
                            fontSize: 10, background: '#DBEAFE', color: '#1D4ED8',
                            padding: '2px 6px', borderRadius: 9999, fontWeight: 700,
                          }}
                          >
                            {t('common.recommended')}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{t(`ruleModal.actionTypes.${id}.desc`)}</div>
                    </div>
                  </button>
                ))}
              </ModalField>
              <ModalField label={t('ruleModal.population')}>
                {POPULATION_KEYS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPopulation(p)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px',
                      borderRadius: 10, cursor: 'pointer', marginBottom: 6, width: '100%',
                      background: population === p ? '#F0FDF4' : '#F8FAFC',
                      border: `1px solid ${population === p ? '#86EFAC' : '#E5E7EB'}`,
                      fontFamily: 'inherit', textAlign: 'left',
                    }}
                  >
                    <div style={{
                      width: 16, height: 16, borderRadius: '50%', flexShrink: 0,
                      background: population === p ? '#16A34A' : '#fff',
                      border: `1.5px solid ${population === p ? '#16A34A' : '#D1D5DB'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                    >
                      {population === p && <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff' }} />}
                    </div>
                    <span style={{ fontSize: 13, fontWeight: population === p ? 600 : 400, color: '#374151' }}>{t(`ruleModal.populations.${p}`)}</span>
                  </button>
                ))}
              </ModalField>
            </div>
          )}

          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <ModalField label={t('ruleModal.schedule.startDate')}><input type="date" style={inputStyle} /></ModalField>
                <ModalField label={t('ruleModal.schedule.startTime')}><input type="time" style={inputStyle} /></ModalField>
                <ModalField label={t('ruleModal.schedule.endDate')}><input type="date" style={inputStyle} /></ModalField>
                <ModalField label={t('ruleModal.schedule.endTime')}><input type="time" style={inputStyle} /></ModalField>
              </div>
              <ModalField label={t('ruleModal.motif')}>
                <textarea
                  rows={3}
                  value={motif}
                  onChange={(e) => setMotif(e.target.value)}
                  placeholder={t('ruleModal.motifPlaceholder')}
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </ModalField>
            </div>
          )}

          {step === 4 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ background: '#F0FDF4', border: '1px solid #86EFAC', borderRadius: 12, padding: 16 }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: '#166534', marginBottom: 10 }}>{t('ruleModal.summaryTitle')}</div>
                {summaryRows.map((r) => (
                  <div key={r.key} style={{ display: 'flex', gap: 8, fontSize: 13, marginBottom: 5 }}>
                    <span style={{ fontWeight: 600, color: '#374151', minWidth: 140 }}>{t(`ruleModal.summaryFields.${r.key}`)}</span>
                    <span style={{ color: '#111827' }}>{r.value}</span>
                  </div>
                ))}
              </div>
              <ModalField label={t('ruleModal.previewTitle')}>
                <div style={{
                  background: '#FFF7ED', border: '1px solid #FED7AA',
                  borderLeft: '4px solid #F97316', borderRadius: 10,
                  padding: '12px 14px', fontSize: 13, color: '#1E293B',
                  lineHeight: 1.6, fontStyle: 'italic',
                }}
                >
                  &laquo; {preview} &raquo;
                </div>
              </ModalField>
            </div>
          )}
        </div>

        <div style={{
          padding: '14px 24px', borderTop: '1px solid #F1F5F9', flexShrink: 0,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          background: '#FAFBFC',
        }}
        >
          <GhostBtn onClick={onClose}>{t('common.cancel')}</GhostBtn>
          <div style={{ display: 'flex', gap: 8 }}>
            {step > 1 && (
              <GhostBtn onClick={() => setStep((s) => s - 1)}>{t('common.back')}</GhostBtn>
            )}
            {step < TOTAL_STEPS ? (
              <PrimaryBtn onClick={() => setStep((s) => s + 1)}>{t('common.continue')}</PrimaryBtn>
            ) : (
              <PrimaryBtn icon="check" onClick={onClose}>{t('ruleModal.activateRule')}</PrimaryBtn>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
