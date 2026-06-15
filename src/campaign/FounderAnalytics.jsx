import { useState } from 'react';
import { AnalyticsDashboard } from './AnalyticsDashboard.jsx';

const SECRET = 'kapsul2026founders';
const BASE = import.meta.env.VITE_API_BASE ?? '';

export function FounderAnalytics() {
  const [authed, setAuthed] = useState(false);
  const [password, setPassword] = useState('');
  const [data, setData] = useState(null);
  const [cogData, setCogData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const login = async () => {
    if (password !== SECRET) { setError('Wrong password'); return; }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${BASE}/campaign/analytics/data?password=${encodeURIComponent(SECRET)}`);
      const json = await res.json();
      const cogRes = await fetch(`${BASE}/campaign/analytics/cognitive?password=${encodeURIComponent(SECRET)}`);
      const cogJson = await cogRes.json();
      if (json.error) { setError(json.error); return; }
      setData(json);
      setCogData(cogJson.error ? null : cogJson);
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

  return (
    <div style={{
      minHeight: '100vh', background: '#F8FAFC',
      fontFamily: "'DM Sans', Inter, sans-serif", padding: '32px 24px',
    }}>
      <AnalyticsDashboard data={data} cogData={cogData} />
    </div>
  );
}
