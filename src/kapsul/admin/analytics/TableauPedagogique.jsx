import { useEffect, useState } from 'react';
import {
  AdminBadge, AdminCard, EmptyState, GhostBtn, PedagoStatusBadge,
  PrimaryBtn, SectionHeader,
} from './adminPrimitives.jsx';
import {
  fetchTableauPedagogique,
  fetchTeacherClasses,
  postRecommendationDecision,
} from './teacher-analytics-api.js';
import { useAdminTranslation } from '../i18n/useAdminTranslation.js';

const METRIC_I18N = { mastery: 'mastery', retention: 'retentionJ7', transfer: 'transfer' };
const QUALITY_COLUMN_KEYS = ['competence', 'volume', 'diversity', 'temporality', 'traceability', 'comparability', 'signal'];

function CompetenceCard({ c, t }) {
  const [open, setOpen] = useState(false);
  const values = {
    mastery: c.maitrise ?? c.mastery,
    retention: c.retention ?? c.retention_j7,
    transfer: c.transfert ?? c.transfer,
  };

  return (
    <AdminCard style={{ cursor: 'pointer' }} hover>
      <div onClick={() => setOpen(!open)} role="presentation">
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
          <div style={{ fontWeight: 700, fontSize: 13.5, color: '#111827' }}>{c.name || c.label}</div>
          <PedagoStatusBadge status={c.statut || c.status} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {Object.entries(METRIC_I18N).map(([key, i18nKey]) => (
            <div key={key}>
              <div style={{ fontSize: 10, color: '#9CA3AF', marginBottom: 3 }}>{t(`pedagogy.competence.${i18nKey}`)}</div>
              {values[key] != null ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ flex: 1, height: 5, background: '#F1F5F9', borderRadius: 3 }}>
                    <div style={{
                      width: `${Math.min(100, values[key])}%`, height: '100%',
                      background: values[key] >= 65 ? '#16A34A' : values[key] >= 45 ? '#D97706' : '#94A3B8',
                      borderRadius: 3,
                    }}
                    />
                  </div>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: '#111827' }}>{values[key]}%</span>
                </div>
              ) : (
                <span style={{ fontSize: 11, color: '#9CA3AF' }}>{t('common.notEstablished')}</span>
              )}
            </div>
          ))}
        </div>
      </div>
      {open && c.pente && (
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #F1F5F9', fontSize: 11.5, color: '#6B7280', lineHeight: 1.6 }}>
          {c.pente}
          {c.n != null && ` · n = ${c.n} étudiant(s) avec au moins une observation.`}
        </div>
      )}
    </AdminCard>
  );
}

function EvolutionBars({ items, t }) {
  if (!items?.length) {
    return (
      <EmptyState message={t('pedagogy.evolution.empty')} />
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {items.map((e) => (
        <div key={e.name || e.label}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
            <span style={{ fontWeight: 600, color: '#111827' }}>{e.name || e.label}</span>
            <span style={{ color: '#9CA3AF' }}>
              {e.avant ?? e.before}% → <strong style={{ color: '#16A34A' }}>{e.apres ?? e.after}%</strong>
            </span>
          </div>
          <div style={{ position: 'relative', height: 10, background: '#F1F5F9', borderRadius: 5 }}>
            <div style={{
              position: 'absolute', left: 0, top: 0, height: '100%',
              width: `${e.avant ?? e.before ?? 0}%`, background: '#CBD5E1', borderRadius: 5,
            }}
            />
            <div style={{
              position: 'absolute', left: 0, top: 0, height: '100%',
              width: `${e.apres ?? e.after ?? 0}%`, background: '#16A34A', opacity: 0.85, borderRadius: 5,
            }}
            />
          </div>
        </div>
      ))}
      <div style={{ fontSize: 11, color: '#9CA3AF' }}>
        {t('common.cohortDisclaimer')}
      </div>
    </div>
  );
}

function RecommendationCard({ r, onDecision, t }) {
  const [decision, setDecision] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleDecision = async (d) => {
    setSaving(true);
    try {
      if (r.id) await postRecommendationDecision(r.id, d);
      setDecision(d);
      onDecision?.(r.id, d);
    } catch {
      setDecision(d);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ border: '1px solid #DBEAFE', borderRadius: 12, padding: 16, background: '#F8FAFF' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
        {r.combinaison && <AdminBadge color="#1D4ED8" bg="#EFF6FF" border="#BFDBFE">{r.combinaison}</AdminBadge>}
        {r.concept && <span style={{ fontSize: 11.5, color: '#6B7280' }}>{r.concept}</span>}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {[
          { labelKey: 'finding', value: r.interpretation || r.constat },
          { labelKey: 'elements', value: r.elements },
          { labelKey: 'confidenceLevel', value: r.confiance || r.confidence },
          { labelKey: 'alternative', value: r.alternative },
          { labelKey: 'proposedAction', value: r.action },
          { labelKey: 'objective', value: r.objectif || r.objective },
        ].filter((row) => row.value).map((row) => (
          <div key={row.labelKey} style={{ display: 'flex', gap: 12 }}>
            <div style={{
              fontSize: 10.5, fontWeight: 700, color: '#1D4ED8', width: 160, flexShrink: 0,
              textTransform: 'uppercase', letterSpacing: '0.04em',
            }}
            >
              {t(`pedagogy.actionPlan.fields.${row.labelKey}`)}
            </div>
            <div style={{ fontSize: 12.5, color: '#374151', lineHeight: 1.5 }}>{row.value}</div>
          </div>
        ))}
      </div>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginTop: 12, paddingTop: 12, borderTop: '1px solid #DBEAFE', flexWrap: 'wrap', gap: 8,
      }}
      >
        {r.reeval && (
          <div style={{ fontSize: 11, color: '#6B7280' }}>
            Réévaluation : <strong style={{ color: '#111827' }}>{r.reeval}</strong>
          </div>
        )}
        <div style={{ display: 'flex', gap: 8 }}>
          <GhostBtn small disabled={saving || !!decision} onClick={() => handleDecision('refused')}>{t('common.refuse')}</GhostBtn>
          <GhostBtn small disabled={saving || !!decision} onClick={() => handleDecision('modified')}>{t('common.modify')}</GhostBtn>
          <PrimaryBtn icon="check" small disabled={saving || !!decision} onClick={() => handleDecision('accepted')}>{t('common.accept')}</PrimaryBtn>
        </div>
      </div>
      {decision && (
        <div style={{ marginTop: 8, fontSize: 11.5, color: '#1D4ED8' }}>
          {t('common.decisionRecorded', { decision })}
        </div>
      )}
    </div>
  );
}

export function TableauPedagogique() {
  const { t } = useAdminTranslation();
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchTeacherClasses()
      .then((res) => {
        if (cancelled) return;
        const list = res.classes || res.items || [];
        setClasses(list);
        if (list.length) setSelectedClassId(list[0].id || list[0].class_id);
      })
      .catch(() => { if (!cancelled) setClasses([]); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchTableauPedagogique(selectedClassId)
      .then((res) => { if (!cancelled) setData(res); })
      .catch((err) => {
        if (!cancelled) {
          setData(null);
          setError(err.message || t('users.errors.loadFailed'));
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [selectedClassId]);

  const competences = data?.competences || data?.competencies || [];
  const besoins = data?.besoins || data?.collective_needs || {};
  const erreurs = besoins.erreurs || besoins.errors || [];
  const aides = besoins.aidesEfficaces || besoins.effective_aids || [];
  const evolution = data?.evolution || data?.evolution_items || [];
  const qualite = data?.qualite || data?.data_quality || [];
  const recos = data?.recommendations || data?.recos || [];

  const selectedClass = classes.find((c) => (c.id || c.class_id) === selectedClassId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{
        fontSize: 12, color: '#6B7280', background: '#F8FAFC',
        border: '1px solid #F1F5F9', borderRadius: 10, padding: '10px 14px', lineHeight: 1.6,
      }}
      >
        {t('pedagogy.disclaimer')}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        {classes.length > 0 ? (
          <div style={{ display: 'flex', gap: 4, background: '#F1F5F9', borderRadius: 10, padding: 4, flexWrap: 'wrap' }}>
            {classes.map((c) => {
              const id = c.id || c.class_id;
              const name = c.name || c.label;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedClassId(id)}
                  style={{
                    padding: '6px 14px', borderRadius: 8, border: 'none', cursor: 'pointer',
                    fontFamily: 'inherit', fontWeight: 600, fontSize: 12,
                    background: selectedClassId === id ? '#fff' : 'transparent',
                    color: selectedClassId === id ? '#1D4ED8' : '#6B7280',
                    boxShadow: selectedClassId === id ? '0 1px 4px rgba(15,23,42,.08)' : 'none',
                  }}
                >
                  {name}
                </button>
              );
            })}
          </div>
        ) : (
          <span style={{ fontSize: 13, color: '#6B7280' }}>
            {selectedClass?.name || t('pedagogy.noClassAvailable')}
          </span>
        )}
        <GhostBtn icon="download" small disabled>{t('pedagogy.exportSummary')}</GhostBtn>
      </div>

      {loading && (
        <EmptyState message={t('common.loadingPedagogyTable')} />
      )}

      {!loading && error && (
        <EmptyState message={t('pedagogy.loadErrorHint', { error })} />
      )}

      {!loading && !error && (
        <>
          <div>
            <SectionHeader
              title={t('pedagogy.competence.mapTitle')}
              subtitle={t('pedagogy.competence.mapSubtitle')}
            />
            {competences.length === 0 ? (
              <EmptyState message={t('pedagogy.competence.empty')} />
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 14 }}>
                {competences.map((c) => (
                  <CompetenceCard key={c.name || c.label || c.id} c={c} t={t} />
                ))}
              </div>
            )}
          </div>

          <AdminCard>
            <SectionHeader title={t('pedagogy.collectiveNeeds.title')} subtitle={t('pedagogy.collectiveNeeds.subtitle')} />
            {(erreurs.length === 0 && aides.length === 0) ? (
              <EmptyState message={t('pedagogy.collectiveNeeds.empty')} />
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                <div>
                  <div style={{
                    fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase',
                    letterSpacing: '0.06em', marginBottom: 10,
                  }}
                  >
                    {t('pedagogy.collectiveNeeds.recurringErrors')}
                  </div>
                  {erreurs.length === 0 ? (
                    <div style={{ fontSize: 12, color: '#9CA3AF', fontStyle: 'italic' }}>{t('pedagogy.collectiveNeeds.noDominantErrors')}</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {erreurs.map((e) => (
                        <div
                          key={e.label || e.id}
                          style={{
                            border: '1px solid #FDE68A', background: '#FFFBEB', borderRadius: 10,
                            padding: '9px 12px', display: 'flex', justifyContent: 'space-between', gap: 10,
                          }}
                        >
                          <div>
                            <div style={{ fontSize: 12.5, fontWeight: 600, color: '#111827' }}>{e.label}</div>
                            {e.concept && <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 1 }}>{e.concept}</div>}
                          </div>
                          {e.freq != null && (
                            <AdminBadge color="#B45309" bg="#fff" border="#FDE68A">{e.freq}%</AdminBadge>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <div style={{
                    fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase',
                    letterSpacing: '0.06em', marginBottom: 10,
                  }}
                  >
                    {t('pedagogy.collectiveNeeds.confirmedAids')}
                  </div>
                  {aides.length === 0 ? (
                    <div style={{ fontSize: 12, color: '#9CA3AF', fontStyle: 'italic' }}>{t('pedagogy.collectiveNeeds.noConfirmedAids')}</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {aides.map((a) => (
                        <div
                          key={a.aide || a.id}
                          style={{ border: '1px solid #BBF7D0', background: '#F0FDF4', borderRadius: 10, padding: '9px 12px' }}
                        >
                          <div style={{ fontSize: 12.5, fontWeight: 600, color: '#111827' }}>
                            {a.aide}{a.concept ? ` · ${a.concept}` : ''}
                          </div>
                          {a.effet && <div style={{ fontSize: 11, color: '#6B7280', marginTop: 1 }}>{a.effet}</div>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </AdminCard>

          <AdminCard>
            <SectionHeader title={t('pedagogy.evolution.title')} subtitle={t('pedagogy.evolution.subtitle')} />
            <EvolutionBars items={evolution} t={t} />
          </AdminCard>

          <AdminCard>
            <SectionHeader
              title={t('pedagogy.quality.title')}
              subtitle={t('pedagogy.quality.subtitle')}
              action={<GhostBtn icon="calendar" small disabled>{t('pedagogy.quality.scheduleMeasure')}</GhostBtn>}
            />
            {qualite.length === 0 ? (
              <EmptyState message={t('pedagogy.quality.empty')} />
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                    {QUALITY_COLUMN_KEYS.map((key) => (
                      <th key={key} style={{
                        padding: '8px 10px', textAlign: 'left', fontSize: 10.5, fontWeight: 700,
                        color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em',
                      }}
                      >
                        {t(`pedagogy.quality.columns.${key}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {qualite.map((q) => (
                    <tr key={q.concept || q.competence} style={{ borderBottom: '1px solid #F8FAFC' }}>
                      <td style={{ padding: '9px 10px', fontWeight: 600, color: '#111827' }}>{q.concept || q.competence}</td>
                      <td style={{ padding: '9px 10px', color: '#374151' }}>{q.volume}</td>
                      <td style={{ padding: '9px 10px', color: '#374151' }}>{q.diversite || q.diversity}</td>
                      <td style={{ padding: '9px 10px', color: '#374151' }}>{q.temporalite || q.temporality}</td>
                      <td style={{ padding: '9px 10px', color: '#374151' }}>{q.tracabilite || q.traceability}</td>
                      <td style={{ padding: '9px 10px', color: '#374151' }}>{q.comparabilite || q.comparability}</td>
                      <td style={{ padding: '9px 10px' }}>
                        {q.signal && (
                          <AdminBadge color="#475569" bg="#F1F5F9" border="#E2E8F0">{q.signal}</AdminBadge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </AdminCard>

          <div>
            <SectionHeader
              title={t('pedagogy.actionPlan.title')}
              subtitle={t('pedagogy.actionPlan.subtitle')}
            />
            {recos.length === 0 ? (
              <EmptyState message={t('pedagogy.actionPlan.empty')} />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {recos.map((r) => (
                  <RecommendationCard key={r.id || r.combinaison} r={r} t={t} />
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
