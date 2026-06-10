import { useState } from 'react';

const SECRET = 'kapsul2026founders';
const BASE = import.meta.env.VITE_API_BASE ?? '';

export function FounderAnalytics() {
  const [authed, setAuthed] = useState(false);
  const [password, setPassword] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const login = async () => {
    if (password !== SECRET) { setError('Wrong password'); return; }
    setLoading(true);
    try {
      const res = await fetch(`${BASE}/campaign/analytics-data?secret=${SECRET}`);
      const json = await res.json();
      if (json.error) { setError(json.error); return; }
      setData(json);
      setAuthed(true);
    } catch (e) {
      setError('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  if (!authed) return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: '#F8FAFC', fontFamily: "'DM Sans', Inter, sans-serif",
    }}>
      <div style={{
        background: '#fff', borderRadius: 20, padding: 40, maxWidth: 380, width: '100%',
        boxShadow: '0 8px 32px rgba(15,23,42,0.1)', border: '1px solid #E5E7EB',
      }}>
        <div style={{ fontSize: 28, marginBottom: 8 }}>🔐</div>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: '#111827', marginBottom: 4 }}>
          Kapsul Founder Analytics
        </h2>
        <p style={{ fontSize: 13, color: '#6B7280', marginBottom: 24 }}>
          Private dashboard — founders only
        </p>
        <input
          type="password"
          placeholder="Enter password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && login()}
          style={{
            width: '100%', padding: '10px 14px', border: '1px solid #E5E7EB',
            borderRadius: 8, fontFamily: 'inherit', fontSize: 14,
            outline: 'none', marginBottom: 12, boxSizing: 'border-box',
          }}
        />
        {error && <div style={{ color: '#EF4444', fontSize: 13, marginBottom: 8 }}>{error}</div>}
        <button
          type="button"
          onClick={login}
          style={{
            width: '100%', padding: 12, background: '#2563EB', color: '#fff',
            border: 'none', borderRadius: 8, fontWeight: 600, fontSize: 14,
            cursor: 'pointer', fontFamily: 'inherit',
          }}
        >
          {loading ? 'Loading...' : 'Access Dashboard →'}
        </button>
      </div>
    </div>
  );

  const { leads, feedback, summary } = data;

  return (
    <div style={{
      minHeight: '100vh', background: '#F8FAFC',
      fontFamily: "'DM Sans', Inter, sans-serif", padding: '32px 24px',
    }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>

        <div style={{ marginBottom: 32 }}>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: '#111827', margin: 0 }}>
            📊 Kapsul Campaign Analytics
          </h1>
          <p style={{ color: '#6B7280', fontSize: 14, marginTop: 4 }}>
            Private — Naman, Suvijay, Victor only
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 32 }}>
          {[
            { label: 'Total Leads', value: summary.total_leads, color: '#2563EB', icon: '👤' },
            { label: 'Feedback Received', value: summary.total_feedback, color: '#10B981', icon: '💬' },
            { label: 'Avg Rating', value: `${summary.avg_rating}/5`, color: '#F59E0B', icon: '⭐' },
            { label: 'Schools', value: summary.schools.length, color: '#8B5CF6', icon: '🏫' },
          ].map(kpi => (
            <div key={kpi.label} style={{
              background: '#fff', borderRadius: 16, padding: '20px 24px',
              border: '1px solid #E5E7EB', boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
            }}>
              <div style={{ fontSize: 24, marginBottom: 8 }}>{kpi.icon}</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: kpi.color }}>{kpi.value}</div>
              <div style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>{kpi.label}</div>
            </div>
          ))}
        </div>

        {summary.schools.length > 0 && (
          <div style={{
            background: '#fff', borderRadius: 16, padding: 24,
            border: '1px solid #E5E7EB', marginBottom: 24,
          }}>
            <h3 style={{ fontSize: 14, fontWeight: 700, color: '#111827', marginBottom: 12 }}>
              🏫 Schools / Institutions
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {summary.schools.map(school => (
                <span key={school} style={{
                  background: '#EFF6FF', color: '#2563EB', padding: '4px 12px',
                  borderRadius: 20, fontSize: 12, fontWeight: 600,
                }}>{school}</span>
              ))}
            </div>
          </div>
        )}

        <div style={{
          background: '#fff', borderRadius: 16, padding: 24,
          border: '1px solid #E5E7EB', marginBottom: 24,
        }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: '#111827', marginBottom: 16 }}>
            💬 Feedback ({feedback.length})
          </h3>
          {feedback.length === 0 ? (
            <p style={{ color: '#9CA3AF', fontSize: 13 }}>No feedback yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {feedback.map((f, i) => (
                <div key={i} style={{
                  padding: 16, background: '#F9FAFB', borderRadius: 12,
                  border: '1px solid #E5E7EB',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, color: '#111827' }}>
                      {f.name || 'Anonymous'} {f.school ? `· ${f.school}` : ''}
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      {f.rating && (
                        <span style={{ color: '#F59E0B', fontSize: 13 }}>
                          {'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}
                        </span>
                      )}
                      <span style={{ fontSize: 11, color: '#9CA3AF' }}>
                        {f.created_at ? new Date(f.created_at).toLocaleDateString() : ''}
                      </span>
                    </div>
                  </div>
                  <p style={{ fontSize: 13, color: '#374151', margin: 0, lineHeight: 1.5 }}>
                    {f.feedback}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{
          background: '#fff', borderRadius: 16, padding: 24,
          border: '1px solid #E5E7EB',
        }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: '#111827', marginBottom: 16 }}>
            👤 Leads ({leads.length})
          </h3>
          {leads.length === 0 ? (
            <p style={{ color: '#9CA3AF', fontSize: 13 }}>No leads yet.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #E5E7EB' }}>
                  {['Name', 'Email', 'Institution', 'Role', 'Date'].map(h => (
                    <th key={h} style={{
                      padding: '8px 12px', textAlign: 'left',
                      fontWeight: 700, color: '#6B7280', fontSize: 11,
                      textTransform: 'uppercase', letterSpacing: '0.05em',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {leads.map((l, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #F3F4F6' }}>
                    <td style={{ padding: '10px 12px', color: '#111827', fontWeight: 500 }}>{l.name || '—'}</td>
                    <td style={{ padding: '10px 12px', color: '#2563EB' }}>{l.email}</td>
                    <td style={{ padding: '10px 12px', color: '#374151' }}>{l.institution || '—'}</td>
                    <td style={{ padding: '10px 12px', color: '#374151' }}>{l.role || '—'}</td>
                    <td style={{ padding: '10px 12px', color: '#9CA3AF' }}>
                      {l.created_at ? new Date(l.created_at).toLocaleDateString() : '—'}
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
