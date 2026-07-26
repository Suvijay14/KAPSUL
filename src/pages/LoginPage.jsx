import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from '../kapsul/auth/AuthContext.jsx';
import { AuthBootstrapGate } from '../kapsul/auth/AuthBootstrapGate.jsx';
import { ADMIN_ANALYTICS_HOME } from '../kapsul/admin/adminRoutes.js';

const ROLES = [
  {
    id: 'student',
    icon: 'graduation-cap',
    titleKey: 'Student',
    titleFr: 'Étudiant',
    subEn: 'Access your courses, AI tutor, and learning profile',
    subFr: 'Accédez à vos cours, tuteur IA et profil d\'apprentissage',
  },
  {
    id: 'professor',
    icon: 'book-open',
    titleKey: 'Professor',
    titleFr: 'Professeur',
    subEn: 'Manage courses, monitor students, set AI rules',
    subFr: 'Gérez les cours, suivez les étudiants, définissez les règles IA',
  },
  {
    id: 'admin',
    icon: 'shield',
    titleKey: 'Administrator',
    titleFr: 'Administrateur',
    subEn: 'Institution oversight, analytics, and governance',
    subFr: 'Pilotage institutionnel, analyses et gouvernance',
  },
];

function RoleIcon({ name }) {
  const paths = {
    'graduation-cap': 'M22 10v6M2 10l10-5 10 5-10 5-10-5zM6 12v5c3 3 9 3 12 0v-5',
    'book-open': 'M2 3h6a4 4 0 014 4v14a3 3 0 00-3-3H2zM22 3h-6a4 4 0 00-4 4v14a3 3 0 013-3h7z',
    shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  };
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name] || ''} />
    </svg>
  );
}

function redirectForRole(role) {
  if (role === 'admin' || role === 'professor') return ADMIN_ANALYTICS_HOME;
  return '/app#v1/student/dashboard/fr';
}

function LoginPageInner() {
  const { user, loading, login } = useAuth();
  const [lang] = useState(() => {
    try {
      return localStorage.getItem('kapsul_admin_lang') === 'en' ? 'en' : 'fr';
    } catch {
      return 'fr';
    }
  });
  const [selectedRole, setSelectedRole] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (loading || !user) return;
    window.location.href = redirectForRole(user.role);
  }, [user, loading]);

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'linear-gradient(180deg,#F8FAFC 0%,#EFF6FF 100%)', color: '#64748B',
        fontFamily: '"DM Sans", system-ui, sans-serif',
      }}
      >
        {lang === 'en' ? 'Loading…' : 'Chargement…'}
      </div>
    );
  }

  if (user) {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center',
        justifyContent: 'center', background: '#fafafa',
      }}
      >
        <div style={{ textAlign: 'center', color: '#6B7280' }}>
          {lang === 'en' ? 'Redirecting...' : 'Redirection…'}
        </div>
      </div>
    );
  }

  const t = (en, fr) => (lang === 'en' ? en : fr);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await login(email, password);
      window.location.href = redirectForRole(data?.role || selectedRole || 'student');
    } catch (err) {
      setError(err.message || t('Sign in failed.', 'Connexion échouée.'));
    } finally {
      setSubmitting(false);
    }
  }

  const inp = {
    width: '100%', boxSizing: 'border-box',
    padding: '11px 14px', borderRadius: 10,
    border: '1px solid #E5E7EB',
    fontSize: 14, fontFamily: 'inherit',
    background: '#fff', color: '#111827',
    outline: 'none', marginBottom: 12,
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(180deg,#F8FAFC 0%,#EFF6FF 55%,#F0FDF4 100%)',
      fontFamily: '"DM Sans", Inter, system-ui, sans-serif',
      padding: '48px 24px 64px',
    }}
    >
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{
            width: 48, height: 48, borderRadius: 14, margin: '0 auto 16px',
            background: 'linear-gradient(135deg,#1D4ED8 0%,#06B6D4 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 900, fontSize: 22,
          }}
          >
            K
          </div>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, color: '#111827', letterSpacing: '-0.02em' }}>
            Kapsul
          </h1>
          <p style={{ margin: '8px 0 0', fontSize: 14, color: '#64748B' }}>
            {t('Sign in to your institution workspace', 'Connectez-vous à votre espace institutionnel')}
          </p>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 14,
          marginBottom: selectedRole ? 28 : 0,
        }}
        >
          {ROLES.map((role) => {
            const active = selectedRole === role.id;
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => setSelectedRole(role.id)}
                style={{
                  textAlign: 'left',
                  background: '#fff',
                  border: active ? '2px solid #2563EB' : '1px solid #E5E7EB',
                  borderRadius: 16,
                  padding: '18px 16px',
                  cursor: 'pointer',
                  boxShadow: active ? '0 8px 28px rgba(37,99,235,.12)' : '0 2px 8px rgba(15,23,42,.04)',
                  fontFamily: 'inherit',
                  transition: 'border-color 150ms, box-shadow 150ms',
                }}
              >
                <div style={{
                  width: 40, height: 40, borderRadius: 10, background: '#EFF6FF',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 12,
                }}
                >
                  <RoleIcon name={role.icon} />
                </div>
                <div style={{ fontWeight: 700, fontSize: 15, color: '#111827', marginBottom: 4 }}>
                  {lang === 'en' ? role.titleKey : role.titleFr}
                </div>
                <div style={{ fontSize: 12.5, color: '#64748B', lineHeight: 1.45 }}>
                  {lang === 'en' ? role.subEn : role.subFr}
                </div>
              </button>
            );
          })}
        </div>

        {selectedRole && (
          <div style={{
            background: '#fff', borderRadius: 16, padding: 28,
            border: '1px solid #E5E7EB',
            boxShadow: '0 8px 30px rgba(15,23,42,.06)',
            maxWidth: 420, margin: '0 auto',
          }}
          >
            <form onSubmit={handleSubmit}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 6 }}>
                Email
              </label>
              <input
                style={inp}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('Institutional email', 'Email institutionnel')}
                required
                onFocus={(e) => { e.target.style.borderColor = '#2563EB'; }}
                onBlur={(e) => { e.target.style.borderColor = '#E5E7EB'; }}
              />
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 6 }}>
                {t('Password', 'Mot de passe')}
              </label>
              <input
                style={inp}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                onFocus={(e) => { e.target.style.borderColor = '#2563EB'; }}
                onBlur={(e) => { e.target.style.borderColor = '#E5E7EB'; }}
              />

              {error && (
                <div style={{
                  fontSize: 12, color: '#DC2626', background: '#FEF2F2',
                  border: '1px solid #FECACA', borderRadius: 8,
                  padding: '8px 10px', marginBottom: 12,
                }}
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                style={{
                  width: '100%', padding: '12px', borderRadius: 10, border: 'none',
                  background: '#2563EB', color: '#fff', fontWeight: 700,
                  fontSize: 14, cursor: submitting ? 'default' : 'pointer',
                  opacity: submitting ? 0.7 : 1, fontFamily: 'inherit',
                }}
              >
                {submitting
                  ? t('Signing in…', 'Connexion…')
                  : t('Sign in', 'Se connecter')}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthProvider>
      <AuthBootstrapGate>
        <LoginPageInner />
      </AuthBootstrapGate>
    </AuthProvider>
  );
}
