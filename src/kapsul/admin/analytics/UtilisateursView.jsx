import { useEffect, useState } from 'react';
import {
  AdminBadge, AdminCard, EmptyState, GhostBtn, PrimaryBtn,
} from './adminPrimitives.jsx';
import { PageKPI } from './shared/PageKPI.jsx';
import { fetchKPIs } from '../analytics-api.js';
import { fetchAdminStudents, fetchTeacherStudents } from './teacher-analytics-api.js';
import { ProfilApprenantModal } from './ProfilApprenantModal.jsx';

function initials(name) {
  return (name || '?').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
}

function formatLastActivity(student) {
  if (student.last_activity_label) return student.last_activity_label;
  if (student.last_login_at) {
    try {
      return new Date(student.last_login_at).toLocaleDateString('fr-FR');
    } catch {
      return student.last_login_at;
    }
  }
  return '—';
}

export function UtilisateursView() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [profileStudent, setProfileStudent] = useState(null);
  const [kpis, setKpis] = useState(null);

  useEffect(() => {
    fetchKPIs().then(setKpis);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const load = async () => {
      try {
        const res = await fetchTeacherStudents();
        if (!cancelled) setStudents(res.students || res.items || []);
        return;
      } catch {
        /* fall through to admin roster */
      }
      try {
        const res = await fetchAdminStudents();
        if (!cancelled) setStudents(res.students || []);
      } catch (err) {
        if (!cancelled) {
          setStudents([]);
          setError(err.message || 'Chargement impossible');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => { cancelled = true; };
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageKPI items={[
        { label: 'Apprenants inscrits', value: students.length || '—', icon: 'users', iconBg: '#EFF6FF', iconColor: '#2563EB' },
        { label: 'Sessions totales', value: kpis?.total_sessions, icon: 'activity', iconBg: '#F0FDF4', iconColor: '#16A34A' },
        { label: 'Messages échangés', value: kpis?.total_messages, icon: 'message-square', iconBg: '#F5F3FF', iconColor: '#7C3AED' },
      ]} />

      <AdminCard>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16, color: '#111827' }}>Apprenants</div>
            <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>
              Suivi individuel — ouvrir un profil pour la vue pédagogique détaillée
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <GhostBtn icon="download" small disabled>CSV</GhostBtn>
            <PrimaryBtn icon="users" disabled>Inviter</PrimaryBtn>
          </div>
        </div>

        {loading && <EmptyState message="Chargement des apprenants…" />}

        {!loading && error && (
          <EmptyState message={`${error}. La liste apparaîtra lorsque des comptes étudiants seront disponibles.`} />
        )}

        {!loading && !error && students.length === 0 && (
          <EmptyState message="Aucun apprenant inscrit pour l'instant." />
        )}

        {!loading && !error && students.length > 0 && (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #F1F5F9' }}>
                {['Nom', 'Email', 'Institution', 'Dernière activité', 'Sessions', 'Statut', ''].map((h) => (
                  <th key={h} style={{
                    padding: '8px 12px', textAlign: 'left', fontSize: 11, fontWeight: 700,
                    color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap',
                  }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {students.map((u, i) => {
                const name = u.full_name || u.name || u.email;
                const status = u.status || 'active';
                const statusColors = status === 'disabled'
                  ? { color: '#6B7280', bg: '#F9FAFB', border: '#E5E7EB' }
                  : { color: '#16A34A', bg: '#F0FDF4', border: '#BBF7D0' };
                return (
                  <tr key={u.id} style={{ borderBottom: '1px solid #F8FAFC', background: i % 2 === 0 ? '#FAFBFC' : '#fff' }}>
                    <td style={{ padding: '12px 12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                        <div style={{
                          width: 32, height: 32, borderRadius: '50%', background: '#E0F2FE',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontWeight: 700, fontSize: 12, color: '#0369A1',
                        }}
                        >
                          {initials(name)}
                        </div>
                        <span style={{ fontWeight: 600, color: '#111827' }}>{name}</span>
                      </div>
                    </td>
                    <td style={{ padding: '12px 12px', color: '#6B7280' }}>{u.email || '—'}</td>
                    <td style={{ padding: '12px 12px', color: '#6B7280' }}>{u.institution || '—'}</td>
                    <td style={{ padding: '12px 12px', color: '#9CA3AF', fontSize: 12 }}>{formatLastActivity(u)}</td>
                    <td style={{ padding: '12px 12px', fontWeight: 600, color: '#374151' }}>{u.session_count ?? '—'}</td>
                    <td style={{ padding: '12px 12px' }}>
                      <AdminBadge {...statusColors} dot>
                        {status === 'disabled' ? 'Inactif' : 'Actif'}
                      </AdminBadge>
                    </td>
                    <td style={{ padding: '12px 12px' }}>
                      <GhostBtn icon="eye" small onClick={() => setProfileStudent(u)}>Profil</GhostBtn>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </AdminCard>

      {profileStudent && (
        <ProfilApprenantModal
          student={profileStudent}
          onClose={() => setProfileStudent(null)}
        />
      )}
    </div>
  );
}
