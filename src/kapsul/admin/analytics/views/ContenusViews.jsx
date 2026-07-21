import { useEffect, useState } from 'react';
import { fetchSupports, fetchTopDocuments } from '../../analytics-api.js';
import { AdminLibrary } from '../../../chat-mvp/AdminLibrary.jsx';
import { KapsulProvider } from '../../../shell.jsx';
import {
  AdminBadge, AdminCard, AdminIcon, EmptyState, GhostBtn, SectionHeader,
} from '../adminPrimitives.jsx';
import { PageKPI } from '../shared/PageKPI.jsx';

export function DocumentsView() {
  const [docs, setDocs] = useState(null);

  useEffect(() => {
    fetchTopDocuments().then((res) => setDocs(res?.documents || []));
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: 'Documents indexés', value: docs?.length ?? '—', icon: 'file-text', iconBg: '#EFF6FF', iconColor: '#2563EB' },
      ]} />

      <AdminCard padding={0} style={{ overflow: 'hidden' }}>
        <div style={{ padding: '20px 20px 0' }}>
          <SectionHeader
            title="Bibliothèque documentaire"
            subtitle="Documents RAG indexés — gestion et upload"
          />
        </div>
        <div style={{ padding: '0 12px 12px' }}>
          <KapsulProvider initial={{ version: 'v1', role: 'admin', screen: 'rag', lang: 'fr' }}>
            <AdminLibrary />
          </KapsulProvider>
        </div>
      </AdminCard>

      {docs && docs.length > 0 && (
        <AdminCard>
          <SectionHeader title="Documents les plus consultés" subtitle="Classement par sessions liées" />
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                {['Document', 'Matière', 'Sessions', 'Chunks'].map((h) => (
                  <th key={h} style={{
                    padding: '8px 10px', textAlign: 'left', fontSize: 11, fontWeight: 700,
                    color: '#9CA3AF', textTransform: 'uppercase',
                  }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {docs.map((d, i) => (
                <tr key={d.id || i} style={{ borderBottom: '1px solid #F8FAFC' }}>
                  <td style={{ padding: '11px 10px', fontWeight: 600 }}>{d.name || d.display_name || '—'}</td>
                  <td style={{ padding: '11px 10px', color: '#6B7280' }}>{d.subject || '—'}</td>
                  <td style={{ padding: '11px 10px', fontWeight: 600 }}>{d.session_count ?? '—'}</td>
                  <td style={{ padding: '11px 10px' }}>{d.chunk_count ?? '—'}</td>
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
  const [supports, setSupports] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSupports().then((res) => {
      setSupports(res?.supports || res?.items || []);
      setLoading(false);
    });
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: 'Supports de cours', value: supports.length || '—', icon: 'book-open', iconBg: '#EFF6FF', iconColor: '#2563EB' },
      ]} />

      <AdminCard>
        <SectionHeader
          title="Supports de cours"
          subtitle="Ressources pédagogiques et matériels de référence"
          action={<GhostBtn icon="plus" small disabled>Ajouter</GhostBtn>}
        />

        {loading && <EmptyState message="Chargement…" />}
        {!loading && supports.length === 0 && (
          <EmptyState message="Aucune donnée pour l'instant." />
        )}

        {!loading && supports.length > 0 && (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                {['Support', 'Type', 'Cours', 'Actions'].map((h) => (
                  <th key={h} style={{
                    padding: '8px 10px', textAlign: 'left', fontSize: 11, fontWeight: 700,
                    color: '#9CA3AF', textTransform: 'uppercase',
                  }}
                  >
                    {h}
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
                      {s.name || s.title || '—'}
                    </div>
                  </td>
                  <td style={{ padding: '12px 10px' }}>
                    {s.type ? (
                      <AdminBadge color="#2563EB" bg="#EFF6FF" border="#BFDBFE">{s.type}</AdminBadge>
                    ) : '—'}
                  </td>
                  <td style={{ padding: '12px 10px', color: '#6B7280' }}>{s.course || '—'}</td>
                  <td style={{ padding: '12px 10px' }}>
                    <GhostBtn icon="eye" small disabled>Voir</GhostBtn>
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
