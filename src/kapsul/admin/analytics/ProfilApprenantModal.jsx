import { useEffect, useState } from 'react';
import {
  AdminBadge, AdminIcon, EmptyState, GhostBtn, PedagoStatusBadge, PrimaryBtn,
} from './adminPrimitives.jsx';
import { FichePedagogiqueTab } from './FichePedagogiqueTab.jsx';
import { fetchStudentProfile } from './teacher-analytics-api.js';
import { useAdminTranslation } from '../i18n/useAdminTranslation.js';

const TABS = ['situation', 'fiche', 'trajectory', 'recommendations'];

function initials(name) {
  return (name || '?').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
}

function PBar({ value, color }) {
  return (
    <div style={{ flex: 1, height: 6, background: '#F1F5F9', borderRadius: 3 }}>
      <div style={{
        width: `${Math.max(2, value || 0)}%`, height: '100%', background: color, borderRadius: 3,
      }}
      />
    </div>
  );
}

function SectionTitle({ icon, color, title, hint }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
      <div style={{
        width: 26, height: 26, borderRadius: 8, background: `${color}14`,
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}
      >
        <AdminIcon name={icon} size={14} color={color} />
      </div>
      <div>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>{title}</div>
        {hint && <div style={{ fontSize: 11, color: '#9CA3AF' }}>{hint}</div>}
      </div>
    </div>
  );
}

export function ProfilApprenantModal({ student, onClose }) {
  const { t } = useAdminTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('situation');
  const [contest, setContest] = useState(false);
  const [contestText, setContestText] = useState('');
  const [contestSent, setContestSent] = useState(false);
  const [decision, setDecision] = useState(null);

  const studentId = student?.id;
  const displayName = student?.full_name || student?.name || student?.email || t('users.profile.learnerDefault');

  const loadColumnKeys = ['concept', 'avgTime', 'attempts', 'hints', 'effort'];
  const dataQualityKeys = [
    { key: 'volume', field: 'volume', icon: 'layers' },
    { key: 'diversity', field: 'diversite', alt: 'diversity', icon: 'grid' },
    { key: 'temporality', field: 'temporalite', alt: 'temporality', icon: 'clock' },
    { key: 'confidence', field: 'confiance', alt: 'confidence', icon: 'shield' },
  ];

  useEffect(() => {
    if (!studentId) return undefined;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchStudentProfile(studentId)
      .then((res) => { if (!cancelled) setData(res.profile || res); })
      .catch((err) => {
        if (!cancelled) {
          setData(null);
          setError(err.message || t('users.profile.unavailable'));
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [studentId, t]);

  if (!student) return null;

  const configuration = data?.configuration || {};
  const dataQuality = data?.dataQuality || data?.data_quality || {};
  const concepts = data?.concepts || [];
  const trajectoire = data?.trajectoire || data?.trajectory || [];
  const strategies = data?.strategies || [];
  const confidence = data?.confidence || data?.calibration || [];
  const load = data?.load || data?.cognitive_load || [];
  const prochaineEtape = data?.prochaineEtape || data?.next_step || {};

  const nextStepRows = [
    { key: 'finding', value: prochaineEtape.constat },
    { key: 'elements', value: prochaineEtape.elements },
    { key: 'confidence', value: prochaineEtape.confiance || prochaineEtape.confidence },
    { key: 'alternative', value: prochaineEtape.alternative },
    { key: 'suggestedAction', value: prochaineEtape.action },
    { key: 'objective', value: prochaineEtape.objectif || prochaineEtape.objective },
  ].filter((r) => r.value);

  const NotEstablished = () => <span style={{ color: '#9CA3AF', fontSize: 11 }}>{t('common.notEstablished')}</span>;

  const renderSituationTab = () => {
    if (loading) return <EmptyState message={t('common.loadingProfile')} />;
    if (error) return <EmptyState message={t('users.profile.unavailableHint', { error })} />;
    if (!data) return <EmptyState message={t('users.profile.insufficientContext')} />;

    return (
      <>
        {configuration.label && (
          <div style={{ border: '1px solid #DBEAFE', background: '#EFF6FF', borderRadius: 14, padding: 16 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: '#1D4ED8', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 4 }}>
              {t('users.profile.configurationLabel')}
            </div>
            <div style={{ fontSize: 15, fontWeight: 800, color: '#111827' }}>{configuration.label}</div>
            {configuration.indices && (
              <div style={{ fontSize: 12.5, color: '#374151', marginTop: 8, lineHeight: 1.6 }}>{configuration.indices}</div>
            )}
            {configuration.action && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontSize: 12, color: '#1D4ED8', fontWeight: 600 }}>
                <AdminIcon name="arrow-right" size={13} color="#1D4ED8" />
                {configuration.action}
              </div>
            )}
          </div>
        )}

        {Object.keys(dataQuality).length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10 }}>
            {dataQualityKeys
              .map(({ key, field, alt, icon }) => ({
                label: t(`users.profile.dataQuality.${key}`),
                value: dataQuality[field] || (alt ? dataQuality[alt] : null),
                icon,
              }))
              .filter((item) => item.value)
              .map((item) => (
                <div key={item.label} style={{ border: '1px solid #F1F5F9', borderRadius: 12, padding: '10px 12px', background: '#FAFBFC' }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 6, fontSize: 10.5, fontWeight: 700,
                    color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em',
                  }}
                  >
                    <AdminIcon name={item.icon} size={12} color="#9CA3AF" />
                    {item.label}
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginTop: 4, lineHeight: 1.4 }}>{item.value}</div>
                </div>
              ))}
          </div>
        )}

        <div>
          <SectionTitle
            icon="target"
            color="#2563EB"
            title={t('users.profile.currentSituation')}
            hint={t('users.profile.currentSituationHint')}
          />
          {concepts.length === 0 ? (
            <EmptyState message={t('users.profile.noCompetenceObservations')} />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {concepts.map((c) => (
                <div key={c.label || c.id} style={{ border: '1px solid #F1F5F9', borderRadius: 10, padding: '12px 14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 600, fontSize: 13, color: '#111827' }}>{c.label}</span>
                      {c.subject && <span style={{ fontSize: 11, color: '#9CA3AF' }}>· {c.subject}</span>}
                    </div>
                    <PedagoStatusBadge status={c.statut || c.status} />
                  </div>
                  {c.maitrise != null && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                      <span style={{ fontSize: 10, color: '#9CA3AF' }}>{t('pedagogy.competence.mastery')}</span>
                      <PBar value={c.maitrise ?? c.mastery} color="#2563EB" />
                      <span style={{ fontSize: 12, fontWeight: 700 }}>{c.maitrise ?? c.mastery}%</span>
                    </div>
                  )}
                  {c.evidence && (
                    <div style={{ fontSize: 11, color: '#9CA3AF' }}>{t('common.evidence')} : {c.evidence}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {confidence.length > 0 && (
          <div>
            <SectionTitle
              icon="scale"
              color="#0891B2"
              title={t('users.profile.calibration')}
              hint={t('users.profile.calibrationHint')}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {confidence.map((c) => (
                <div key={c.concept} style={{ border: '1px solid #F1F5F9', borderRadius: 10, padding: '10px 12px' }}>
                  <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>{c.concept}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 10, color: '#9CA3AF', width: 100 }}>{t('common.declared')}</span>
                    <PBar value={c.declared} color="#94A3B8" />
                    <span style={{ fontSize: 11, fontWeight: 600 }}>{c.declared}%</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    <span style={{ fontSize: 10, color: '#9CA3AF', width: 100 }}>{t('common.actual')}</span>
                    <PBar value={c.actual} color="#2563EB" />
                    <span style={{ fontSize: 11, fontWeight: 600 }}>{c.actual}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {load.length > 0 && (
          <div>
            <SectionTitle icon="clock" color="#F97316" title={t('users.profile.cognitiveLoad')} />
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                  {loadColumnKeys.map((h) => (
                    <th key={h} style={{ padding: '6px 10px', textAlign: 'left', fontSize: 10.5, fontWeight: 700, color: '#9CA3AF' }}>
                      {t(`users.profile.loadColumns.${h}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {load.map((l) => (
                  <tr key={l.concept} style={{ borderBottom: '1px solid #F8FAFC' }}>
                    <td style={{ padding: '9px 10px', fontWeight: 600 }}>{l.concept}</td>
                    <td style={{ padding: '9px 10px' }}>{l.avgTime || l.avg_time || <NotEstablished />}</td>
                    <td style={{ padding: '9px 10px' }}>{l.attempts ?? <NotEstablished />}</td>
                    <td style={{ padding: '9px 10px' }}>{l.hints ?? <NotEstablished />}</td>
                    <td style={{ padding: '9px 10px' }}>{l.effort ?? <NotEstablished />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </>
    );
  };

  const renderTrajectoryTab = () => {
    if (loading) return <EmptyState message={t('common.loadingProfile')} />;
    if (error) return <EmptyState message={t('users.profile.unavailableHint', { error })} />;
    if (!data) return <EmptyState message={t('users.profile.insufficientContext')} />;

    return (
      <div>
        <SectionTitle icon="activity" color="#7C3AED" title={t('users.profile.trajectory')} />
        {trajectoire.length === 0 ? (
          <div style={{ fontSize: 12, color: '#9CA3AF', fontStyle: 'italic' }}>
            {t('users.profile.noTrajectory')}
          </div>
        ) : (
          trajectoire.map((tr) => (
            <div key={`${tr.date}-${tr.activite}`} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderBottom: '1px solid #F8FAFC' }}>
              <div style={{ fontSize: 11, color: '#9CA3AF', width: 44 }}>{tr.date}</div>
              <div style={{ flex: 1, fontSize: 12.5, fontWeight: 500 }}>{tr.activite || tr.activity}</div>
              {tr.aide && <AdminBadge color="#7C3AED" bg="#F5F3FF" border="#DDD6FE">{tr.aide}</AdminBadge>}
              {tr.resultat && <div style={{ fontSize: 12.5, fontWeight: 700 }}>{tr.resultat}</div>}
            </div>
          ))
        )}
      </div>
    );
  };

  const renderRecommendationsTab = () => {
    if (loading) return <EmptyState message={t('common.loadingProfile')} />;
    if (error) return <EmptyState message={t('users.profile.unavailableHint', { error })} />;
    if (!data) return <EmptyState message={t('users.profile.insufficientContext')} />;

    return (
      <>
        <div>
          <SectionTitle icon="lightbulb" color="#16A34A" title={t('users.profile.effectiveStrategies')} />
          {strategies.length === 0 ? (
            <div style={{ fontSize: 12, color: '#9CA3AF', fontStyle: 'italic' }}>{t('users.profile.noEffectiveStrategies')}</div>
          ) : (
            strategies.map((s) => (
              <div key={`${s.aide}-${s.concept}`} style={{ border: '1px solid #BBF7D0', background: '#F0FDF4', borderRadius: 10, padding: '9px 12px', marginBottom: 8 }}>
                <div style={{ fontSize: 12.5, fontWeight: 600 }}>{s.aide} · {s.concept}</div>
                {s.gain && <div style={{ fontSize: 11, color: '#6B7280', marginTop: 1 }}>{s.gain}</div>}
              </div>
            ))
          )}
        </div>

        {data.explication && (
          <div>
            <SectionTitle icon="message-square" color="#111827" title={t('users.profile.explanation')} />
            <div style={{
              fontSize: 13, color: '#374151', lineHeight: 1.7,
              border: '1px solid #F1F5F9', background: '#FAFBFC', borderRadius: 10, padding: '12px 14px',
            }}
            >
              {data.explication}
            </div>
          </div>
        )}

        {prochaineEtape.constat && (
          <div>
            <SectionTitle icon="flag" color="#1D4ED8" title={t('users.profile.nextStep')} />
            <div style={{ border: '1px solid #DBEAFE', borderRadius: 12, padding: 16, background: '#F8FAFF' }}>
              {nextStepRows.map((r) => (
                <div key={r.key} style={{ display: 'flex', gap: 12, marginBottom: 8 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#1D4ED8', width: 140, flexShrink: 0 }}>
                    {t(`users.profile.nextStepFields.${r.key}`)}
                  </div>
                  <div style={{ fontSize: 12.5, color: '#374151', lineHeight: 1.5 }}>{r.value}</div>
                </div>
              ))}
              <div style={{ display: 'flex', gap: 8, marginTop: 12, justifyContent: 'flex-end' }}>
                <GhostBtn small onClick={() => setDecision(t('common.refuse'))}>{t('common.refuse')}</GhostBtn>
                <GhostBtn small onClick={() => setDecision(t('common.modify'))}>{t('common.modify')}</GhostBtn>
                <PrimaryBtn icon="check" small onClick={() => setDecision(t('common.accept'))}>{t('common.accept')}</PrimaryBtn>
              </div>
              {decision && (
                <div style={{ marginTop: 10, fontSize: 11.5, color: '#1D4ED8' }}>
                  {t('common.teacherDecisionRecorded', { decision })}
                </div>
              )}
            </div>
          </div>
        )}

        <div>
          <SectionTitle icon="edit" color="#6B7280" title={t('users.profile.contestability')} />
          {!contest && !contestSent && (
            <GhostBtn icon="flag" small onClick={() => setContest(true)}>{t('users.profile.flagData')}</GhostBtn>
          )}
          {contest && !contestSent && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <textarea
                value={contestText}
                onChange={(e) => setContestText(e.target.value)}
                placeholder={t('users.profile.contestPlaceholder')}
                style={{
                  width: '100%', minHeight: 70, border: '1px solid #E5E7EB', borderRadius: 10,
                  padding: 10, fontFamily: 'inherit', fontSize: 12.5, resize: 'vertical', boxSizing: 'border-box',
                }}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <PrimaryBtn small onClick={() => setContestSent(true)}>{t('common.send')}</PrimaryBtn>
                <GhostBtn small onClick={() => setContest(false)}>{t('common.cancel')}</GhostBtn>
              </div>
            </div>
          )}
          {contestSent && (
            <div style={{ fontSize: 12, color: '#16A34A' }}>
              {t('users.profile.contestSent')}
            </div>
          )}
        </div>
      </>
    );
  };

  return (
    <div
      onClick={onClose}
      role="presentation"
      style={{
        position: 'fixed', inset: 0, background: 'rgba(15,23,42,.35)', backdropFilter: 'blur(2px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: 24,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        style={{
          background: '#fff', borderRadius: 20, width: '100%', maxWidth: 920, maxHeight: '90vh', overflowY: 'auto',
          boxShadow: '0 24px 64px rgba(15,23,42,.25)',
        }}
      >
        <div style={{
          padding: '20px 24px', borderBottom: '1px solid #F1F5F9',
          display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
          position: 'sticky', top: 0, background: '#fff', borderRadius: '20px 20px 0 0', zIndex: 2,
        }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 44, height: 44, borderRadius: '50%', background: '#E0F2FE',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 700, fontSize: 15, color: '#0369A1',
            }}
            >
              {initials(displayName)}
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#111827' }}>{displayName}</div>
              <div style={{ fontSize: 12, color: '#6B7280', marginTop: 1 }}>
                {data?.class || student.institution || t('common.dash')}
                {data?.updated ? ` · ${t('common.lastActivity', { date: data.updated })}` : ''}
                {` · ${t('common.studentView')}`}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            style={{
              width: 30, height: 30, borderRadius: 8, background: '#F8FAFC',
              border: '1px solid #E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
            }}
          >
            <AdminIcon name="x" size={14} color="#6B7280" />
          </button>
        </div>

        <div style={{
          padding: '0 24px', borderBottom: '1px solid #F1F5F9',
          display: 'flex', gap: 4, overflowX: 'auto',
          position: 'sticky', top: 84, background: '#fff', zIndex: 1,
        }}
        >
          {TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '12px 14px', border: 'none', background: 'none',
                fontFamily: 'inherit', fontSize: 12.5, fontWeight: activeTab === tab ? 700 : 500,
                color: activeTab === tab ? '#1D4ED8' : '#6B7280',
                borderBottom: activeTab === tab ? '2px solid #1D4ED8' : '2px solid transparent',
                cursor: 'pointer', whiteSpace: 'nowrap',
              }}
            >
              {t(`users.profile.tabs.${tab}`)}
            </button>
          ))}
        </div>

        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{
            fontSize: 12, color: '#6B7280', background: '#F8FAFC',
            border: '1px solid #F1F5F9', borderRadius: 10, padding: '10px 14px', lineHeight: 1.6,
          }}
          >
            {t('users.profile.disclaimer')}
          </div>

          {activeTab === 'situation' && renderSituationTab()}
          {activeTab === 'fiche' && studentId && <FichePedagogiqueTab studentId={studentId} />}
          {activeTab === 'trajectory' && renderTrajectoryTab()}
          {activeTab === 'recommendations' && renderRecommendationsTab()}
        </div>
      </div>
    </div>
  );
}
