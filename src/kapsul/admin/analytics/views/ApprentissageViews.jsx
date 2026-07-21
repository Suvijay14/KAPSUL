import { useEffect, useState } from 'react';
import { fetchTableauPedagogique } from '../teacher-analytics-api.js';
import {
  AdminCard, EmptyState, GhostBtn, PedagoStatusBadge, SectionHeader,
} from '../adminPrimitives.jsx';
import { PageKPI } from '../shared/PageKPI.jsx';
import { useAdminTranslation } from '../../i18n/useAdminTranslation.js';

function MasteryDot({ v }) {
  const { t } = useAdminTranslation();
  if (v == null) return <span style={{ fontSize: 11, color: '#9CA3AF' }}>{t('common.dash')}</span>;
  const color = v >= 70 ? '#16A34A' : v >= 55 ? '#F97316' : '#B45309';
  const bg = v >= 70 ? '#F0FDF4' : v >= 55 ? '#FFF7ED' : '#FFFBEB';
  return (
    <div style={{
      width: 52, height: 28, borderRadius: 7, background: bg,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontWeight: 700, fontSize: 12, color,
    }}
    >
      {v}%
    </div>
  );
}

export function ProgressionView() {
  const { t } = useAdminTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchTableauPedagogique()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const notions = data?.competencies || data?.competences || [];
  const columnKeys = ['notion', 'mastery', 'status'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: t('views.apprentissage.progression.kpi'), value: notions.length || t('common.dash'), icon: 'trending-up', iconBg: '#F0FDF4', iconColor: '#16A34A' },
      ]} />

      <AdminCard>
        <SectionHeader
          title={t('views.apprentissage.progression.title')}
          subtitle={t('views.apprentissage.progression.subtitle')}
          action={<GhostBtn icon="download" small disabled>{t('common.export')}</GhostBtn>}
        />
        {loading && <EmptyState message={t('common.loading')} />}
        {!loading && notions.length === 0 && (
          <EmptyState message={t('views.apprentissage.progression.empty')} />
        )}
        {!loading && notions.length > 0 && (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                {columnKeys.map((h) => (
                  <th key={h} style={{
                    padding: '8px 10px', textAlign: 'left', fontSize: 11, fontWeight: 700,
                    color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em',
                  }}
                  >
                    {t(`views.apprentissage.progression.columns.${h}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {notions.map((n, i) => (
                <tr key={n.name || n.label || i} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
                  <td style={{ padding: '10px', fontWeight: 600, color: '#111827' }}>{n.name || n.label}</td>
                  <td style={{ padding: '10px' }}><MasteryDot v={n.maitrise ?? n.mastery} /></td>
                  <td style={{ padding: '10px' }}><PedagoStatusBadge status={n.statut || n.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </AdminCard>
    </div>
  );
}

export function RevisionsView() {
  const { t } = useAdminTranslation();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: t('views.apprentissage.revisions.kpi.sessions'), value: t('common.dash'), icon: 'repeat', iconBg: '#F5F3FF', iconColor: '#7C3AED' },
        { label: t('views.apprentissage.revisions.kpi.completionRate'), value: t('common.dash'), icon: 'target', iconBg: '#F0FDF4', iconColor: '#16A34A' },
      ]} />
      <AdminCard>
        <SectionHeader
          title={t('views.apprentissage.revisions.title')}
          subtitle={t('views.apprentissage.revisions.subtitle')}
        />
        <EmptyState message={t('common.empty')} />
      </AdminCard>
    </div>
  );
}

export function EvaluationsView() {
  const { t } = useAdminTranslation();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: t('views.apprentissage.evaluations.kpi'), value: t('common.dash'), icon: 'clipboard-check', iconBg: '#FFF7ED', iconColor: '#F97316' },
      ]} />
      <AdminCard>
        <SectionHeader
          title={t('views.apprentissage.evaluations.title')}
          subtitle={t('views.apprentissage.evaluations.subtitle')}
        />
        <EmptyState message={t('views.apprentissage.evaluations.empty')} />
      </AdminCard>
    </div>
  );
}
