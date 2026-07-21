import { useEffect, useState } from 'react';
import { fetchSupports, fetchTopDocuments } from '../../analytics-api.js';
import { AdminLibrary } from '../../../chat-mvp/AdminLibrary.jsx';
import { KapsulProvider } from '../../../shell.jsx';
import {
  AdminBadge, AdminCard, AdminIcon, EmptyState, GhostBtn, SectionHeader,
} from '../adminPrimitives.jsx';
import { PageKPI } from '../shared/PageKPI.jsx';
import { useAdminTranslation } from '../../i18n/useAdminTranslation.js';

export function DocumentsView() {
  const { t, lang } = useAdminTranslation();
  const [docs, setDocs] = useState(null);

  useEffect(() => {
    fetchTopDocuments().then((res) => setDocs(res?.documents || []));
  }, []);

  const docColumnKeys = ['document', 'subject', 'sessions', 'chunks'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: t('views.contenus.documents.kpi'), value: docs?.length ?? t('common.dash'), icon: 'file-text', iconBg: '#EFF6FF', iconColor: '#2563EB' },
      ]} />

      <AdminCard padding={0} style={{ overflow: 'hidden' }}>
        <div style={{ padding: '20px 20px 0' }}>
          <SectionHeader
            title={t('views.contenus.documents.libraryTitle')}
            subtitle={t('views.contenus.documents.librarySubtitle')}
          />
        </div>
        <div style={{ padding: '0 12px 12px' }}>
          <KapsulProvider initial={{ version: 'v1', role: 'admin', screen: 'rag', lang }}>
            <AdminLibrary />
          </KapsulProvider>
        </div>
      </AdminCard>

      {docs && docs.length > 0 && (
        <AdminCard>
          <SectionHeader
            title={t('views.contenus.documents.topTitle')}
            subtitle={t('views.contenus.documents.topSubtitle')}
          />
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                {docColumnKeys.map((h) => (
                  <th key={h} style={{
                    padding: '8px 10px', textAlign: 'left', fontSize: 11, fontWeight: 700,
                    color: '#9CA3AF', textTransform: 'uppercase',
                  }}
                  >
                    {t(`views.contenus.documents.columns.${h}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {docs.map((d, i) => (
                <tr key={d.id || i} style={{ borderBottom: '1px solid #F8FAFC' }}>
                  <td style={{ padding: '11px 10px', fontWeight: 600 }}>{d.name || d.display_name || t('common.dash')}</td>
                  <td style={{ padding: '11px 10px', color: '#6B7280' }}>{d.subject || t('common.dash')}</td>
                  <td style={{ padding: '11px 10px', fontWeight: 600 }}>{d.session_count ?? t('common.dash')}</td>
                  <td style={{ padding: '11px 10px' }}>{d.chunk_count ?? t('common.dash')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminCard>
      )}
    </div>
  );
}

export function SupportsView() {
  const { t } = useAdminTranslation();
  const [supports, setSupports] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSupports().then((res) => {
      setSupports(res?.supports || res?.items || []);
      setLoading(false);
    });
  }, []);

  const supportColumnKeys = ['support', 'type', 'course', 'actions'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: t('views.contenus.supports.kpi'), value: supports.length || t('common.dash'), icon: 'book-open', iconBg: '#EFF6FF', iconColor: '#2563EB' },
      ]} />

      <AdminCard>
        <SectionHeader
          title={t('views.contenus.supports.title')}
          subtitle={t('views.contenus.supports.subtitle')}
          action={<GhostBtn icon="plus" small disabled>{t('views.contenus.supports.add')}</GhostBtn>}
        />

        {loading && <EmptyState message={t('common.loading')} />}
        {!loading && supports.length === 0 && (
          <EmptyState message={t('common.empty')} />
        )}

        {!loading && supports.length > 0 && (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                {supportColumnKeys.map((h) => (
                  <th key={h} style={{
                    padding: '8px 10px', textAlign: 'left', fontSize: 11, fontWeight: 700,
                    color: '#9CA3AF', textTransform: 'uppercase',
                  }}
                  >
                    {t(`views.contenus.supports.columns.${h}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {supports.map((s, i) => (
                <tr key={s.id || i} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
                  <td style={{ padding: '12px 10px', fontWeight: 600, color: '#111827' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <AdminIcon name="book-open" size={14} color="#6B7280" />
                      {s.name || s.title || t('common.dash')}
                    </div>
                  </td>
                  <td style={{ padding: '12px 10px' }}>
                    {s.type ? (
                      <AdminBadge color="#2563EB" bg="#EFF6FF" border="#BFDBFE">{s.type}</AdminBadge>
                    ) : t('common.dash')}
                  </td>
                  <td style={{ padding: '12px 10px', color: '#6B7280' }}>{s.course || t('common.dash')}</td>
                  <td style={{ padding: '12px 10px' }}>
                    <GhostBtn icon="eye" small disabled>{t('common.view')}</GhostBtn>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </AdminCard>
    </div>
  );
}
