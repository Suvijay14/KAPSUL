import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AdminBadge,
  AdminCard,
  AdminIcon,
  FicheStatutBadge,
  GhostBtn,
  PrimaryBtn,
} from './adminPrimitives.jsx';
import {
  fetchStudentFiche,
  fetchStudentFicheCompetencies,
  validateFicheConfiguration,
} from '../analytics-api.js';
import { FICHE_DIMENSION_LABELS, FICHE_DIMENSION_ORDER } from './ficheReadings.js';
import { useAdminTranslation } from '../i18n/useAdminTranslation.js';

const PRINT_STYLE_ID = 'kapsul-fiche-print-styles';

function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

function defaultPeriod() {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - 30);
  return { start: isoDate(start), end: isoDate(end) };
}

function formatDisplayDate(iso) {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return iso;
  }
}

function emptyDimension(code) {
  return {
    code,
    label: FICHE_DIMENSION_LABELS[code],
    score: null,
    confidence: null,
    n_obs: 0,
    statut: 'donnees_insuffisantes',
    reading_text: '',
    sub_measures: [],
  };
}

function ensurePrintStyles() {
  if (document.getElementById(PRINT_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = PRINT_STYLE_ID;
  style.textContent = `
    @media print {
      body * { visibility: hidden !important; }
      #fiche-print-root, #fiche-print-root * { visibility: visible !important; }
      #fiche-print-root {
        position: absolute !important;
        left: 0 !important;
        top: 0 !important;
        width: 100% !important;
        padding: 16px !important;
        background: #fff !important;
      }
      .fiche-no-print { display: none !important; }
      .fiche-print-only { display: inline !important; }
    }
  `;
  document.head.appendChild(style);
}

function HeaderField({ label, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{
        fontSize: 10, fontWeight: 700, color: '#9CA3AF',
        textTransform: 'uppercase', letterSpacing: '0.06em',
      }}
      >
        {label}
      </div>
      <div style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>{children}</div>
    </div>
  );
}

function DimensionRow({ dim, t }) {
  const [open, setOpen] = useState(false);
  const insufficient = dim.statut === 'donnees_insuffisantes';
  const subs = dim.sub_measures || [];

  return (
    <>
      <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
        <td style={{ padding: '10px 12px', fontWeight: 600, fontSize: 12.5, color: '#111827' }}>
          {dim.label || FICHE_DIMENSION_LABELS[dim.code]}
        </td>
        <td style={{ padding: '10px 12px', fontSize: 12.5, fontWeight: 700, color: '#111827' }}>
          {insufficient || dim.score == null ? '—' : dim.score}
        </td>
        <td style={{ padding: '10px 12px', fontSize: 12.5 }}>
          {insufficient || dim.confidence == null ? '—' : dim.confidence.toFixed(2)}
        </td>
        <td style={{ padding: '10px 12px', fontSize: 12.5 }}>{dim.n_obs ?? 0}</td>
        <td style={{ padding: '10px 12px' }}>
          <FicheStatutBadge status={dim.statut} />
        </td>
        <td style={{ padding: '10px 12px', fontSize: 12, color: '#374151', lineHeight: 1.5, maxWidth: 280 }}>
          {dim.reading_text || '—'}
        </td>
      </tr>
      {subs.length > 0 && (
        <tr style={{ borderBottom: '1px solid #F8FAFC', background: '#FAFBFC' }}>
          <td colSpan={6} style={{ padding: '6px 12px 10px' }}>
            <button
              type="button"
              onClick={() => setOpen(!open)}
              className="fiche-no-print"
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                background: 'none', border: 'none', padding: 0,
                fontSize: 11.5, fontWeight: 600, color: '#2563EB', cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              <AdminIcon name={open ? 'chevron-down' : 'chevron-right'} size={13} color="#2563EB" />
              {t('users.profile.fiche.viewDetail')}
            </button>
            {open && (
              <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {subs.map((s) => (
                  <div
                    key={`${dim.code}-${s.name}`}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
                      fontSize: 11.5, color: '#374151',
                    }}
                  >
                    <span style={{ fontWeight: 600, minWidth: 160 }}>{s.name}</span>
                    <span>{s.value == null ? '—' : s.value}</span>
                    {s.formula_version && (
                      <AdminBadge color="#64748B" bg="#F8FAFC" border="#E2E8F0">
                        {s.formula_version}
                      </AdminBadge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </td>
        </tr>
      )}
    </>
  );
}

function ConfigCard({
  cfg, t, onValidated,
}) {
  const [modifyOpen, setModifyOpen] = useState(false);
  const [note, setNote] = useState('');
  const [localValidation, setLocalValidation] = useState(null);
  const [busy, setBusy] = useState(false);
  const compatible = cfg.compatible === true;
  const validation = localValidation || cfg.teacher_validation || 'pending';

  const submit = async (decision) => {
    if (!cfg.id || busy) return;
    if (decision === 'modified' && !note.trim()) {
      setModifyOpen(true);
      return;
    }
    setBusy(true);
    try {
      await validateFicheConfiguration(cfg.id, { decision, note: note.trim() || null });
      setLocalValidation(decision);
      setModifyOpen(false);
      onValidated?.();
    } catch {
      /* non-blocking — teacher can retry */
    } finally {
      setBusy(false);
    }
  };

  const validationLabel = () => {
    if (validation === 'accepted') return t('users.profile.fiche.validation.accepted', { date: formatDisplayDate(cfg.validated_at) });
    if (validation === 'modified') return t('users.profile.fiche.validation.modified', { date: formatDisplayDate(cfg.validated_at) });
    if (validation === 'rejected') return t('users.profile.fiche.validation.rejected', { date: formatDisplayDate(cfg.validated_at) });
    return t('users.profile.fiche.validation.pending');
  };

  return (
    <AdminCard
      style={{
        opacity: compatible ? 1 : 0.72,
        background: compatible ? '#fff' : '#F9FAFB',
      }}
      padding={16}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 10,
          background: compatible ? '#EFF6FF' : '#F1F5F9',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: 800, fontSize: 16, color: compatible ? '#1D4ED8' : '#94A3B8',
          flexShrink: 0,
        }}
        >
          {cfg.code}
        </div>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#111827', lineHeight: 1.4 }}>
          {cfg.label}
        </div>
      </div>

      <AdminBadge
        color={compatible ? '#16A34A' : '#6B7280'}
        bg={compatible ? '#F0FDF4' : '#F3F4F6'}
        border={compatible ? '#BBF7D0' : '#E5E7EB'}
        dot
      >
        {compatible ? t('users.profile.fiche.compatible') : t('users.profile.fiche.notActivated')}
      </AdminBadge>

      {compatible && (
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {cfg.force != null && (
            <div>
              <div style={{ fontSize: 10, color: '#9CA3AF', marginBottom: 4 }}>
                {t('users.profile.fiche.force')}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ flex: 1, height: 6, background: '#F1F5F9', borderRadius: 3 }}>
                  <div style={{
                    width: `${Math.min(100, cfg.force)}%`, height: '100%',
                    background: '#16A34A', borderRadius: 3,
                  }}
                  />
                </div>
                <span style={{ fontSize: 12, fontWeight: 700 }}>{cfg.force}</span>
              </div>
            </div>
          )}
          {cfg.meaning && (
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', marginBottom: 4 }}>
                {t('users.profile.fiche.whatItMeans')}
              </div>
              <div style={{ fontSize: 12, color: '#374151', lineHeight: 1.55 }}>{cfg.meaning}</div>
            </div>
          )}
          {cfg.action && (
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', marginBottom: 4 }}>
                {t('users.profile.fiche.suggestedAction')}
              </div>
              <div style={{ fontSize: 12, color: '#1D4ED8', fontWeight: 600, lineHeight: 1.55 }}>{cfg.action}</div>
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {cfg.reevaluation_at && (
              <AdminBadge color="#64748B" bg="#F8FAFC" border="#E2E8F0">
                {t('users.profile.fiche.reevaluation')}: {formatDisplayDate(cfg.reevaluation_at)}
              </AdminBadge>
            )}
            {cfg.audit && (
              <AdminBadge color="#7C3AED" bg="#F5F3FF" border="#DDD6FE">
                {cfg.audit}
              </AdminBadge>
            )}
          </div>

          <div style={{
            marginTop: 4, paddingTop: 10, borderTop: '1px solid #F1F5F9',
            fontSize: 11.5, color: '#6B7280',
          }}
          >
            {validationLabel()}
          </div>

          {validation === 'pending' && cfg.id && (
            <div className="fiche-no-print" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {modifyOpen && (
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t('users.profile.fiche.modifyNoteRequired')}
                  style={{
                    width: '100%', minHeight: 60, border: '1px solid #E5E7EB', borderRadius: 8,
                    padding: 8, fontFamily: 'inherit', fontSize: 12, resize: 'vertical', boxSizing: 'border-box',
                  }}
                />
              )}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <PrimaryBtn small disabled={busy} onClick={() => submit('accepted')}>
                  {t('common.accept')}
                </PrimaryBtn>
                <GhostBtn
                  small
                  disabled={busy}
                  onClick={() => {
                    if (modifyOpen) submit('modified');
                    else setModifyOpen(true);
                  }}
                >
                  {t('common.modify')}
                </GhostBtn>
                <GhostBtn small disabled={busy} onClick={() => submit('rejected')}>
                  {t('common.refuse')}
                </GhostBtn>
              </div>
            </div>
          )}
        </div>
      )}
    </AdminCard>
  );
}

export function FichePedagogiqueTab({ studentId }) {
  const { t } = useAdminTranslation();
  const initialPeriod = useMemo(() => defaultPeriod(), []);
  const [periodStart, setPeriodStart] = useState(initialPeriod.start);
  const [periodEnd, setPeriodEnd] = useState(initialPeriod.end);
  const [competencies, setCompetencies] = useState([]);
  const [competencyId, setCompetencyId] = useState('');
  const [fiche, setFiche] = useState(null);
  const [error, setError] = useState(null);
  const [traceOpen, setTraceOpen] = useState(false);

  const loadFiche = useCallback(async (cid, start, end) => {
    setError(null);
    try {
      const data = await fetchStudentFiche(studentId, {
        competencyId: cid || undefined,
        periodStart: start,
        periodEnd: end,
      });
      setFiche(data);
      if (data?.header?.competency?.id && !cid) {
        setCompetencyId(data.header.competency.id);
      }
    } catch (err) {
      setFiche(null);
      setError(err.message || t('users.profile.fiche.loadError'));
    }
  }, [studentId, t]);

  const loadCompetencies = useCallback(async (start, end) => {
    try {
      const res = await fetchStudentFicheCompetencies(studentId, { periodStart: start, periodEnd: end });
      const list = res?.competencies || [];
      setCompetencies(list);
      if (list.length && !competencyId) {
        setCompetencyId(list[0].id);
        return list[0].id;
      }
      return competencyId || list[0]?.id || '';
    } catch {
      setCompetencies([]);
      return competencyId || '';
    }
  }, [studentId, competencyId]);

  useEffect(() => {
    if (!studentId) return undefined;
    let cancelled = false;
    (async () => {
      const cid = await loadCompetencies(periodStart, periodEnd);
      if (!cancelled) await loadFiche(cid, periodStart, periodEnd);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial mount only
  }, [studentId]);

  useEffect(() => {
    ensurePrintStyles();
  }, []);

  const handlePeriodApply = async () => {
    const cid = await loadCompetencies(periodStart, periodEnd);
    const selected = competencyId || cid;
    await loadFiche(selected, periodStart, periodEnd);
  };

  const handleCompetencyChange = async (nextId) => {
    setCompetencyId(nextId);
    await loadFiche(nextId, periodStart, periodEnd);
  };

  const handleRefreshAfterValidation = async () => {
    await loadFiche(competencyId, periodStart, periodEnd);
  };

  const handlePrint = () => {
    window.print();
  };

  const header = fiche?.header || {
    learner_id: '—',
    competency: { label: '—' },
    module: { label: '—' },
    calculated_at: null,
    confidence_threshold: 0.65,
  };

  const dimensions = useMemo(() => {
    const byCode = Object.fromEntries((fiche?.dimensions || []).map((d) => [d.code, d]));
    return FICHE_DIMENSION_ORDER.map((code) => byCode[code] || emptyDimension(code));
  }, [fiche]);

  const configurations = fiche?.configurations || ['A', 'B', 'C', 'D', 'E', 'F'].map((code) => ({
    code,
    compatible: false,
    label: '',
  }));

  const compte = fiche?.compte_rendu || { paragraph: '', disclaimer: '' };
  const metricVersions = fiche?.audit?.metric_versions || {};
  const sentencesUsed = fiche?.compte_rendu?.sentences_used || [];

  return (
    <div id="fiche-print-root">
      <div className="fiche-no-print" style={{
        display: 'flex', justifyContent: 'flex-end', marginBottom: 12,
      }}
      >
        <GhostBtn icon="download" small onClick={handlePrint}>
          {t('users.profile.fiche.export')}
        </GhostBtn>
      </div>

      {error && (
        <div style={{
          fontSize: 12, color: '#DC2626', background: '#FEF2F2',
          border: '1px solid #FECACA', borderRadius: 10, padding: '10px 14px', marginBottom: 12,
        }}
        >
          {error}
        </div>
      )}

      <AdminCard padding={16} style={{ marginBottom: 16 }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
          gap: 14,
        }}
        >
          <HeaderField label={t('users.profile.fiche.learnerId')}>
            {header.learner_id || '—'}
          </HeaderField>

          <HeaderField label={t('users.profile.fiche.competency')}>
            <select
              value={competencyId}
              onChange={(e) => handleCompetencyChange(e.target.value)}
              disabled={competencies.length === 0}
              className="fiche-no-print"
              style={{
                width: '100%', fontSize: 12.5, fontWeight: 600, fontFamily: 'inherit',
                border: '1px solid #E5E7EB', borderRadius: 8, padding: '6px 8px',
                background: '#fff', color: '#111827',
              }}
            >
              {competencies.length === 0 ? (
                <option value="">{t('users.profile.fiche.noCompetency')}</option>
              ) : (
                competencies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label || c.id}
                    {c.n_events != null ? ` (${c.n_events})` : ''}
                  </option>
                ))
              )}
            </select>
            <span className="fiche-print-only" style={{ display: 'none' }}>
              {header.competency?.label || '—'}
            </span>
          </HeaderField>

          <HeaderField label={t('users.profile.fiche.module')}>
            {header.module?.label || header.module?.id || '—'}
          </HeaderField>

          <HeaderField label={t('users.profile.fiche.period')}>
            <div className="fiche-no-print" style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="date"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                style={{
                  fontSize: 12, border: '1px solid #E5E7EB', borderRadius: 8,
                  padding: '5px 8px', fontFamily: 'inherit',
                }}
              />
              <span style={{ color: '#9CA3AF' }}>→</span>
              <input
                type="date"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                style={{
                  fontSize: 12, border: '1px solid #E5E7EB', borderRadius: 8,
                  padding: '5px 8px', fontFamily: 'inherit',
                }}
              />
              <GhostBtn small onClick={handlePeriodApply}>{t('common.apply')}</GhostBtn>
            </div>
            <span style={{ fontSize: 12 }}>
              {formatDisplayDate(header.period?.start || periodStart)}
              {' → '}
              {formatDisplayDate(header.period?.end || periodEnd)}
            </span>
          </HeaderField>

          <HeaderField label={t('users.profile.fiche.calculatedAt')}>
            {formatDisplayDate(header.calculated_at)}
          </HeaderField>

          <HeaderField label={t('users.profile.fiche.confidenceThreshold')}>
            <AdminBadge color="#64748B" bg="#F8FAFC" border="#E2E8F0">
              {header.confidence_threshold ?? 0.65}
            </AdminBadge>
          </HeaderField>
        </div>
      </AdminCard>

      <div style={{ marginBottom: 8 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#111827', marginBottom: 10 }}>
          {t('users.profile.fiche.dimensionsTitle')}
        </div>
        <div style={{ overflowX: 'auto', border: '1px solid #F1F5F9', borderRadius: 12 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
            <thead>
              <tr style={{ background: '#FAFBFC', borderBottom: '1px solid #F1F5F9' }}>
                {['dimension', 'score', 'confidence', 'nObs', 'statut', 'reading'].map((col) => (
                  <th
                    key={col}
                    style={{
                      padding: '8px 12px', textAlign: 'left',
                      fontSize: 10.5, fontWeight: 700, color: '#9CA3AF',
                      textTransform: 'uppercase', letterSpacing: '0.05em',
                    }}
                  >
                    {t(`users.profile.fiche.columns.${col}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dimensions.map((dim) => (
                <DimensionRow key={dim.code} dim={dim} t={t} />
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ marginTop: 20, marginBottom: 8 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#111827', marginBottom: 10 }}>
          {t('users.profile.fiche.configurationsTitle')}
        </div>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
          gap: 12,
        }}
        >
          {configurations.map((cfg) => (
            <ConfigCard
              key={cfg.code}
              cfg={cfg}
              t={t}
              onValidated={handleRefreshAfterValidation}
            />
          ))}
        </div>
      </div>

      <AdminCard padding={16} style={{ marginTop: 20 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#111827', marginBottom: 10 }}>
          {t('users.profile.fiche.compteRenduTitle')}
        </div>
        <div style={{ fontSize: 13, color: '#374151', lineHeight: 1.75, marginBottom: 12 }}>
          {compte.paragraph || t('users.profile.fiche.compteRenduEmpty')}
        </div>
        <div style={{ fontSize: 11.5, color: '#6B7280', fontStyle: 'italic', lineHeight: 1.6, marginBottom: 12 }}>
          {compte.disclaimer || t('users.profile.fiche.disclaimer')}
        </div>

        <button
          type="button"
          onClick={() => setTraceOpen(!traceOpen)}
          className="fiche-no-print"
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: 'none', border: 'none', padding: 0,
            fontSize: 11.5, fontWeight: 600, color: '#64748B', cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          <AdminIcon name={traceOpen ? 'chevron-down' : 'chevron-right'} size={13} color="#64748B" />
          {t('users.profile.fiche.traceability')}
        </button>

        {traceOpen && (
          <div style={{
            marginTop: 10, padding: 12, background: '#F8FAFC',
            borderRadius: 10, border: '1px solid #F1F5F9',
            fontSize: 11.5, color: '#374151', lineHeight: 1.6,
          }}
          >
            {sentencesUsed.length > 0 && (
              <div style={{ marginBottom: 10 }}>
                <div style={{ fontWeight: 700, marginBottom: 4 }}>{t('users.profile.fiche.sentencesUsed')}</div>
                <div>{sentencesUsed.join(', ')}</div>
              </div>
            )}
            <div style={{ fontWeight: 700, marginBottom: 6 }}>{t('users.profile.fiche.metricVersions')}</div>
            {Object.keys(metricVersions).length === 0 ? (
              <span style={{ color: '#9CA3AF' }}>—</span>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {Object.entries(metricVersions).map(([key, ver]) => (
                  <div key={key} style={{ display: 'flex', gap: 8 }}>
                    <span style={{ fontWeight: 600, minWidth: 180 }}>{key}</span>
                    <AdminBadge color="#64748B" bg="#fff" border="#E2E8F0">{ver}</AdminBadge>
                  </div>
                ))}
              </div>
            )}
            {fiche?.audit?.audit_row_id && (
              <div style={{ marginTop: 8, fontSize: 10.5, color: '#9CA3AF' }}>
                audit: {fiche.audit.audit_row_id}
              </div>
            )}
          </div>
        )}
      </AdminCard>
    </div>
  );
}
