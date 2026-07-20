import { useState, useEffect } from 'react';
import { useAuth } from './AuthContext.jsx';
import { pingApi } from '../api-base.js';

const UI_ROLE_TO_API = {
  'Étudiant': 'student',
  'Professeur': 'professor',
  'Admin': 'admin',
};

export function LoginModal({ onSuccess, defaultRole = 'Étudiant' }) {
  const { login, register } = useAuth();
  const [mode,     setMode]     = useState('login');
  const [role,     setRole]     = useState(defaultRole);
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);
  const [status,   setStatus]   = useState('');

  useEffect(() => { pingApi(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    setStatus('Connexion en cours…');
    try {
      const apiRole = UI_ROLE_TO_API[role] || 'student';
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(email, password, fullName, '', apiRole);
      }
      onSuccess?.(apiRole);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setStatus('');
    }
  }

  const inp = {
    width: '100%', boxSizing: 'border-box',
    padding: '10px 12px', borderRadius: 8,
    border: '1px solid #E2E8F0',
    fontSize: 14, fontFamily: 'inherit',
    background: '#F8FAFC', color: '#0F172A',
    outline: 'none', marginBottom: 10,
  };

  const btn = (primary) => ({
    width: '100%', padding: '12px', borderRadius: 10,
    border: 'none', fontSize: 14, fontWeight: 700,
    fontFamily: 'inherit', cursor: loading ? 'default' : 'pointer',
    opacity: loading ? 0.7 : 1,
    background: primary ? '#0F172A' : 'transparent',
    color: primary ? '#FFFFFF' : '#64748B',
    marginTop: primary ? 4 : 0,
  });

  const btnLabel = loading
    ? status || 'Connexion…'
    : mode === 'login' ? 'Se connecter' : 'Créer mon compte';

  return (
    <div style={{
      background: 'rgba(255,255,255,0.95)',
      backdropFilter: 'blur(20px)',
      border: '1px solid rgba(15,23,42,0.06)',
      borderRadius: 24,
      padding: 28,
      boxShadow: '0 30px 60px -20px rgba(15,23,42,0.18)',
      width: '100%', maxWidth: 360,
    }}>
      {/* Logo + title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
        <div style={{
          width: 32, height: 32, borderRadius: 9,
          background: 'linear-gradient(90deg,#2563eb,#06b6d4,#f97316)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontWeight: 900, fontSize: 16,
        }}>K</div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, color: '#0F172A' }}>
            {mode === 'login' ? 'Connexion' : 'Créer un compte'}
          </div>
          <div style={{ fontSize: 12, color: '#64748B' }}>Plateforme Kapsul</div>
        </div>
      </div>

      {/* Role selector */}
      <div style={{
        display: 'flex', background: '#F1F5F9',
        borderRadius: 10, padding: 3, marginBottom: 16,
      }}>
        {['Étudiant', 'Professeur', 'Admin'].map(r => (
          <button key={r} type="button" onClick={() => setRole(r)} style={{
            flex: 1, background: role === r ? '#FFF' : 'transparent',
            color: role === r ? '#0F172A' : '#64748B',
            border: 'none', padding: '7px 0', borderRadius: 8,
            fontWeight: 600, fontSize: 12, fontFamily: 'inherit',
            cursor: 'pointer',
            boxShadow: role === r ? '0 1px 3px rgba(15,23,42,0.08)' : 'none',
          }}>{r}</button>
        ))}
      </div>

      <form onSubmit={handleSubmit}>
        {mode === 'register' && (
          <input
            style={inp} type="text" placeholder="Nom complet"
            value={fullName} onChange={e => setFullName(e.target.value)} required
          />
        )}
        <input
          style={inp} type="email" placeholder="Email institutionnel"
          value={email} onChange={e => setEmail(e.target.value)} required
        />
        <input
          style={inp} type="password"
          placeholder={mode === 'register' ? 'Mot de passe (6 caractères min.)' : 'Mot de passe'}
          value={password} onChange={e => setPassword(e.target.value)} required
        />

        {error && (
          <div style={{
            fontSize: 12, color: '#EF4444', background: '#FEF2F2',
            border: '1px solid #FECACA', borderRadius: 6,
            padding: '8px 10px', marginBottom: 8,
          }}>
            {error}
          </div>
        )}

        {loading && (
          <div style={{
            fontSize: 12, color: '#64748B', textAlign: 'center',
            marginBottom: 8,
          }}>
            Le serveur peut mettre jusqu&apos;à 30 s à démarrer la première fois.
          </div>
        )}

        <button type="submit" style={btn(true)} disabled={loading}>
          {btnLabel}
        </button>
      </form>

      {/* Toggle mode */}
      <div style={{ textAlign: 'center', marginTop: 12, fontSize: 12, color: '#94A3B8' }}>
        {mode === 'login' ? (
          <>Pas encore de compte ?{' '}
            <span
              style={{ color: '#2563EB', cursor: 'pointer', fontWeight: 600 }}
              onClick={() => { setMode('register'); setError(''); }}
            >S&apos;inscrire</span>
          </>
        ) : (
          <>Déjà un compte ?{' '}
            <span
              style={{ color: '#2563EB', cursor: 'pointer', fontWeight: 600 }}
              onClick={() => { setMode('login'); setError(''); }}
            >Se connecter</span>
          </>
        )}
      </div>

      <div style={{ textAlign: 'center', marginTop: 10, fontSize: 11, color: '#94A3B8' }}>
        En continuant, tu acceptes la{' '}
        <span style={{ color: '#2563EB' }}>charte numérique</span> de ton établissement.
      </div>
    </div>
  );
}
