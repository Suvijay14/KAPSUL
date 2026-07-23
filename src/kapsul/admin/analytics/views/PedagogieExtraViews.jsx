import { useEffect, useMemo, useState } from 'react';
import { exportReport, fetchKPIs, fetchReferentielMesure, fetchTechnicalFile } from '../../analytics-api.js';
import {
  AdminBadge, AdminCard, EmptyState, PrimaryBtn, SectionHeader,
} from '../adminPrimitives.jsx';
import { PageKPI } from '../shared/PageKPI.jsx';
import { useAdminTranslation } from '../../i18n/useAdminTranslation.js';

const DIMENSION_DEFS = [
  { id: 1, key: 'initialLevel', measurable: false },
  { id: 2, key: 'progression', measurable: true },
  { id: 3, key: 'mastery', measurable: true },
  { id: 4, key: 'retention', measurable: true },
  { id: 5, key: 'transfer', measurable: false },
  { id: 6, key: 'aidResponse', measurable: false },
  { id: 7, key: 'cognitiveLoad', measurable: true },
  { id: 8, key: 'metacognition', measurable: false },
  { id: 9, key: 'selfRegulation', measurable: false },
  { id: 10, key: 'feedbackUse', measurable: false },
  { id: 11, key: 'helpSeeking', measurable: true },
];

function useDoc2Dimensions(t) {
  return useMemo(
    () => DIMENSION_DEFS.map(({ id, key, measurable }) => ({
      id,
      name: t(`views.pedagogieExtra.referentiel.dimensions.${key}`),
      measurable,
    })),
    [t],
  );
}

export function AuditPedagogiqueView() {
  const { t } = useAdminTranslation();
  const [sections, setSections] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchTechnicalFile()
      .then((res) => {
        if (!cancelled) {
          setSections(Array.isArray(res?.sections) && res.sections.length > 0 ? res.sections : null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSections(null);
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <AdminCard>
        <SectionHeader
          title={t('views.pedagogieExtra.audit.title')}
          subtitle={t('views.pedagogieExtra.audit.subtitle')}
        />
        {loading && <EmptyState message={t('common.loading')} />}
        {!loading && !sections && (
          <EmptyState message={t('views.pedagogieExtra.audit.unavailable')} />
        )}
        {!loading && sections && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {sections.map((section) => (
              <div
                key={section.id || section.title}
                style={{
                  background: '#F8FAFC', padding: 16, borderRadius: 12, border: '1px solid #F1F5F9',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 15, color: '#111827', marginBottom: 10 }}>
                  {section.title}
                </div>
                {section.items?.length > 0 ? (
                  <ul style={{
                    margin: 0, paddingLeft: 20, fontSize: 13, color: '#374151', lineHeight: 1.65,
                  }}
                  >
                    {section.items.map((item, idx) => (
                      <li key={`${section.id}-${idx}`}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <div style={{ fontSize: 13, color: '#9CA3AF', fontStyle: 'italic' }}>
                    {t('common.empty')}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </AdminCard>
    </div>
  );
}

export function ReferentielMesureView() {
  const { t } = useAdminTranslation();
  const doc2Dimensions = useDoc2Dimensions(t);
  const [apiDims, setApiDims] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchReferentielMesure().then((res) => {
      if (!cancelled) {
        setApiDims(res?.dimensions || null);
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, []);

  const dimensions = apiDims || doc2Dimensions;
  const columnKeys = ['number', 'dimension', 'status', 'notes'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: t('views.pedagogieExtra.referentiel.kpi.dimensions'), value: 11, icon: 'scale', iconBg: '#EFF6FF', iconColor: '#2563EB' },
        {
          label: t('views.pedagogieExtra.referentiel.kpi.measurable'),
          value: dimensions.filter((d) => d.measurable || d.status === 'measurable').length,
          icon: 'check',
          iconBg: '#F0FDF4',
          iconColor: '#16A34A',
        },
        {
          label: t('views.pedagogieExtra.referentiel.kpi.notDeployed'),
          value: dimensions.filter((d) => !(d.measurable || d.status === 'measurable')).length,
          icon: 'clock',
          iconBg: '#FFFBEB',
          iconColor: '#B45309',
        },
      ]} />

      <AdminCard>
        <SectionHeader
          title={t('views.pedagogieExtra.referentiel.title')}
          subtitle={t('views.pedagogieExtra.referentiel.subtitle')}
        />
        {loading && !apiDims && <EmptyState message={t('common.loading')} />}
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
              {columnKeys.map((h) => (
                <th key={h} style={{
                  padding: '8px 12px', textAlign: 'left', fontSize: 11, fontWeight: 700,
                  color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.07em',
                }}
                >
                  {t(`views.pedagogieExtra.referentiel.columns.${h}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dimensions.map((d, i) => {
              const measurable = d.measurable || d.status === 'measurable';
              return (
                <tr key={d.id || i} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
                  <td style={{ padding: '12px', color: '#9CA3AF', fontWeight: 600 }}>{d.id ?? i + 1}</td>
                  <td style={{ padding: '12px', fontWeight: 600, color: '#111827' }}>{d.name || d.label}</td>
                  <td style={{ padding: '12px' }}>
                    <AdminBadge
                      color={measurable ? '#16A34A' : '#B45309'}
                      bg={measurable ? '#F0FDF4' : '#FFFBEB'}
                      border={measurable ? '#BBF7D0' : '#FDE68A'}
                      dot
                    >
                      {measurable
                        ? t('views.pedagogieExtra.referentiel.statusMeasurable')
                        : t('views.pedagogieExtra.referentiel.statusNotDeployed')}
                    </AdminBadge>
                  </td>
                  <td style={{ padding: '12px', color: '#6B7280', fontSize: 12 }}>{d.notes || d.description || t('common.dash')}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </AdminCard>
    </div>
  );
}

export function ExportCenterView() {
  const { t, lang } = useAdminTranslation();
  const [kpis, setKpis] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(null);

  useEffect(() => {
    fetchKPIs().then(setKpis);
  }, []);

  const handleExport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const csv = await exportReport('progression_cohorte', lang);
      if (!csv) {
        setExportError(t('exports.insufficient'));
        return;
      }
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = t('exports.progression_cohorte.filename');
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setExportError(t('exports.insufficient'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <AdminCard>
        <SectionHeader
          title={t('exports.title')}
          subtitle={t('exports.subtitle')}
          action={(
            <PrimaryBtn icon="download" onClick={handleExport} disabled={exporting}>
              {t('common.exportCsv')}
            </PrimaryBtn>
          )}
        />
        {exportError && <EmptyState message={exportError} />}
        {!exportError && !kpis ? (
          <EmptyState message={t('exports.insufficient')} />
        ) : (
          !exportError && (
            <div style={{ fontSize: 13, color: '#6B7280', lineHeight: 1.6 }}>
              {t('exports.description')}
            </div>
          )
        )}
      </AdminCard>
    </div>
  );
}
