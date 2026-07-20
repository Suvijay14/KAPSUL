import { useState, useEffect } from 'react';
import { useAuth } from '../auth/AuthContext.jsx';

const BASE = import.meta.env.VITE_API_BASE ?? '';
const ADMIN_KEY = import.meta.env.VITE_ADMIN_KEY || '';

function adminHeaders(extra = {}) {
  const headers = { ...extra };
  if (ADMIN_KEY) headers['X-Admin-Key'] = ADMIN_KEY;
  return headers;
}

function AdminPanelGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B' }}>
        Chargement…
      </div>
    );
  }

  if (user?.role !== 'admin') {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexDirection: 'column', gap: 8, fontFamily: '"DM Sans", system-ui, sans-serif',
        background: '#F8FAFC', color: '#475569', padding: 24, textAlign: 'center',
      }}
      >
        <div style={{ fontWeight: 700, fontSize: 16, color: '#0F172A' }}>Accès réservé aux administrateurs</div>
        <div style={{ fontSize: 13 }}>Connectez-vous avec un compte admin ou ouvrez le centre de pilotage à /admin.</div>
      </div>
    );
  }

  return <AdminPanelInner />;
}

export function AdminPanel() {
  return <AdminPanelGate />;
}

function AdminPanelInner() {
  const [students, setStudents] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [search,   setSearch]   = useState('');
  const [kpis,     setKpis]     = useState(null);

  useEffect(() => {
    Promise.all([
      fetch(`${BASE}/api/v1/admin/students`, { headers: adminHeaders() }).then(r => r.json()),
      fetch(`${BASE}/api/v1/admin/learning-pulse`, { headers: adminHeaders() }).then(r => r.json()),
    ]).then(([s, k]) => {
      setStudents(s.students || []);
      setKpis(k);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  async function toggleStudent(id, currentStatus) {
    const action = currentStatus === 'active' ? 'disable' : 'enable';
    await fetch(`${BASE}/api/v1/admin/students/${id}/${action}`, {
      method: 'PATCH',
      headers: adminHeaders(),
    });
    setStudents(prev => prev.map(s =>
      s.id === id ? { ...s, status: action === 'disable' ? 'disabled' : 'active' } : s
    ));
  }

  async function deleteStudent(id) {
    if (!window.confirm('Supprimer cet étudiant ?')) return;
    await fetch(`${BASE}/api/v1/admin/students/${id}`, {
      method: 'DELETE',
      headers: adminHeaders(),
    });
    setStudents(prev => prev.filter(s => s.id !== id));
  }

  const filtered = students.filter(s =>
    s.email?.toLowerCase().includes(search.toLowerCase()) ||
    s.full_name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{
      minHeight: '100vh', background: '#F8FAFC',
      fontFamily: '"DM Sans", system-ui, sans-serif',
    }}>
      {/* Header */}
      <div style={{ background: '#0F172A' }}>
        <div style={{ height: 4, background: 'linear-gradient(90deg,#2563EB,#06B6D4,#F97316)' }} />
        <div style={{
          padding: '16px 32px', display: 'flex',
          alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 32, height: 32, borderRadius: 8,
              background: 'linear-gradient(90deg,#2563eb,#06b6d4,#f97316)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff', fontWeight: 900, fontSize: 16,
            }}>K</div>
            <div>
              <div style={{ color: '#fff', fontWeight: 700, fontSize: 15 }}>Kapsul Admin</div>
              <div style={{ color: '#94A3B8', fontSize: 11 }}>
                Panneau d'administration · Accès authentifié requis
              </div>
            </div>
          </div>
          <span style={{
            fontSize: 11, fontWeight: 600, padding: '4px 10px',
            borderRadius: 999, background: 'rgba(16,185,129,0.15)',
            color: '#10B981', border: '1px solid rgba(16,185,129,0.3)',
          }}>
            🔒 Privacy Firewall Actif
          </span>
        </div>
      </div>

      <div style={{ padding: '28px 32px', maxWidth: 1200, margin: '0 auto' }}>

        {/* KPI Row */}
        {kpis && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 14, marginBottom: 28 }}>
            {[
              { label: 'Étudiants inscrits', value: students.length,               color: '#2563EB' },
              { label: 'Sessions totales',   value: kpis.total_sessions   || 0,    color: '#06B6D4' },
              { label: 'Messages échangés',  value: kpis.total_messages   || 0,    color: '#10B981' },
              { label: 'Requêtes bloquées',  value: kpis.blocked_requests || 0,    color: '#F59E0B' },
            ].map(card => (
              <div key={card.label} style={{
                background: '#fff', border: '1px solid #E2E8F0',
                borderLeft: `3px solid ${card.color}`,
                borderRadius: 10, padding: '16px 18px',
                boxShadow: '0 2px 8px rgba(15,23,42,0.04)',
              }}>
                <div style={{
                  fontSize: 11, color: '#94A3B8', fontWeight: 600,
                  textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6,
                }}>
                  {card.label}
                </div>
                <div style={{ fontSize: 28, fontWeight: 700, color: '#0F172A' }}>
                  {typeof card.value === 'number' ? card.value.toLocaleString('fr-FR') : card.value}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Search + Student Table */}
        <div style={{
          background: '#fff', border: '1px solid #E2E8F0',
          borderRadius: 12, overflow: 'hidden',
          boxShadow: '0 2px 8px rgba(15,23,42,0.04)',
        }}>
          <div style={{
            padding: '16px 20px', borderBottom: '1px solid #F1F5F9',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}>
            <div style={{ fontWeight: 700, fontSize: 15, color: '#0F172A' }}>
              Étudiants inscrits
              <span style={{
                marginLeft: 8, fontSize: 11, color: '#64748B',
                background: '#F1F5F9', padding: '2px 8px',
                borderRadius: 999, fontWeight: 500,
              }}>{students.length}</span>
            </div>
            <input
              placeholder="Rechercher par nom ou email..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{
                padding: '7px 12px', borderRadius: 8, border: '1px solid #E2E8F0',
                fontSize: 13, fontFamily: 'inherit', background: '#F8FAFC',
                width: 260, color: '#0F172A', outline: 'none',
              }}
            />
          </div>

          {loading ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#94A3B8' }}>
              Chargement...
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#94A3B8' }}>
              {students.length === 0
                ? 'Aucun étudiant inscrit pour le moment.'
                : 'Aucun résultat pour cette recherche.'}
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#F8FAFC' }}>
                  {['Nom', 'Email', 'Institution', 'Sessions', 'Dernière connexion', 'Statut', 'Actions'].map(h => (
                    <th key={h} style={{
                      padding: '10px 16px', fontSize: 11, fontWeight: 700,
                      color: '#94A3B8', textAlign: 'left',
                      textTransform: 'uppercase', letterSpacing: '0.05em',
                      borderBottom: '1px solid #F1F5F9',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((s, i) => (
                  <tr key={s.id} style={{
                    background: i % 2 === 0 ? '#fff' : '#FAFAFA',
                    borderBottom: '1px solid #F8FAFC',
                  }}>
                    <td style={{ padding: '12px 16px', fontSize: 13, fontWeight: 600, color: '#0F172A' }}>
                      {s.full_name || '—'}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: 12, color: '#64748B' }}>
                      {s.email}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: 12, color: '#64748B' }}>
                      {s.institution || '—'}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: 12, color: '#64748B' }}>
                      {s.session_count || 0}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: 11, color: '#94A3B8' }}>
                      {s.last_login_at
                        ? new Date(s.last_login_at).toLocaleDateString('fr-FR')
                        : 'Jamais'}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{
                        fontSize: 11, fontWeight: 600, padding: '3px 8px',
                        borderRadius: 999,
                        background: s.status === 'active' ? '#F0FDF4' : '#FEF2F2',
                        color:      s.status === 'active' ? '#16A34A' : '#EF4444',
                      }}>
                        {s.status === 'active' ? '● Actif' : '● Désactivé'}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          onClick={() => toggleStudent(s.id, s.status)}
                          style={{
                            fontSize: 11, fontWeight: 600, padding: '4px 10px',
                            borderRadius: 6, border: '1px solid #E2E8F0',
                            background: '#F8FAFC', color: '#374151',
                            cursor: 'pointer', fontFamily: 'inherit',
                          }}
                        >
                          {s.status === 'active' ? 'Désactiver' : 'Réactiver'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteStudent(s.id)}
                          style={{
                            fontSize: 11, fontWeight: 600, padding: '4px 10px',
                            borderRadius: 6, border: '1px solid #FECACA',
                            background: '#FEF2F2', color: '#EF4444',
                            cursor: 'pointer', fontFamily: 'inherit',
                          }}
                        >
                          Supprimer
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
