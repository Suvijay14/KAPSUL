import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from '../kapsul/auth/AuthContext.jsx';
import { ADMIN_ANALYTICS_HOME } from '../kapsul/admin/adminRoutes.js';
import { pingApi } from '../kapsul/api-base.js';
import { KapsulIcons as Icons } from '../kapsul/icons.jsx';
import {
  LOGIN_COPY, mapAuthError, persistLoginLang, readLoginLang,
} from './login/login-i18n.js';
import '../kapsul/landing.css';

const GRADIENT = 'linear-gradient(90deg, #2563eb 0%, #06b6d4 50%, #f97316 100%)';
const ROLES = ['student', 'professor', 'admin'];

function redirectForRole(role) {
  if (role === 'admin' || role === 'professor') return ADMIN_ANALYTICS_HOME;
  return '/app';
}

function KMark({ size = 32 }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: size * 0.3,
      background: GRADIENT,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: '#fff', fontWeight: 900, fontSize: size * 0.55,
      letterSpacing: '-0.02em',
      boxShadow: '0 4px 16px rgba(37,99,235,0.18)',
      flexShrink: 0,
    }}>K</div>
  );
}

function Plexus() {
  const nodes = [
    [60, 40], [120, 30], [80, 90], [40, 140], [100, 150],
    [160, 90], [150, 160], [200, 50], [210, 140], [260, 110],
  ];
  const edges = [
    [0, 1], [0, 2], [1, 2], [1, 5], [2, 3], [2, 4], [3, 4], [4, 6],
    [5, 6], [5, 7], [5, 9], [6, 8], [7, 9], [8, 9], [1, 7], [2, 5],
  ];
  return (
    <svg viewBox="0 0 300 200" className="kp-plexus" style={{ width: '100%', height: 'auto', display: 'block' }}>
      <defs>
        <linearGradient id="kp-login-edge" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#2563eb" />
          <stop offset="50%" stopColor="#06b6d4" />
          <stop offset="100%" stopColor="#f97316" />
        </linearGradient>
      </defs>
      {edges.map(([a, b], i) => (
        <line
          key={i}
          x1={nodes[a][0]} y1={nodes[a][1]}
          x2={nodes[b][0]} y2={nodes[b][1]}
          stroke="url(#kp-login-edge)" strokeWidth="1.2" strokeOpacity="0.55"
        />
      ))}
      {nodes.map((n, i) => (
        <circle
          key={i}
          cx={n[0]} cy={n[1]}
          r={i % 3 === 0 ? 5 : 3.5}
          fill={i === 0 ? '#2563eb' : i === nodes.length - 1 ? '#f97316' : '#0891b2'}
          className="kp-node"
          style={{ animationDelay: `${i * 0.3}s` }}
        />
      ))}
    </svg>
  );
}

function LangToggle({ lang, setLang }) {
  return (
    <div style={{
      display: 'flex', background: '#F1F5F9', borderRadius: 6,
      padding: 2, fontSize: 12, fontWeight: 600,
    }}>
      {['fr', 'en'].map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => { setLang(l); persistLoginLang(l); }}
          style={{
            padding: '4px 10px',
            background: lang === l ? '#fff' : 'transparent',
            color: lang === l ? '#2563EB' : '#64748B',
            border: 'none', borderRadius: 4, cursor: 'pointer',
            fontFamily: 'inherit', fontWeight: 600,
          }}
        >{l.toUpperCase()}</button>
      ))}
    </div>
  );
}

function LoginAuthCard({
  lang, copy, role, setRole, mode, setMode,
}) {
  const { login, register } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { pingApi(); }, []);

  const inp = {
    width: '100%', boxSizing: 'border-box',
    padding: '10px 12px', borderRadius: 8,
    border: '1px solid #E2E8F0',
    fontSize: 14, fontFamily: 'inherit',
    background: '#F8FAFC', color: '#0F172A',
    outline: 'none', marginBottom: 10,
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setInfo('');

    if (mode === 'register') {
      if (password.length < 6) {
        setError(copy.errors.passwordShort);
        return;
      }
      if (password !== confirmPassword) {
        setError(copy.errors.passwordMismatch);
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const data = await login(email, password);
        window.location.href = redirectForRole(data?.role || role);
        return;
      }
      const data = await register(email, password, fullName, '', role);
      if (data?.token) {
        window.location.href = redirectForRole(data?.role || role);
        return;
      }
      setInfo(copy.errors.accountCreated);
    } catch (err) {
      setError(mapAuthError(err.message, lang));
    } finally {
      setSubmitting(false);
    }
  }

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setInfo('');
  };

  return (
    <div style={{
      background: 'rgba(255,255,255,0.95)',
      backdropFilter: 'blur(20px)',
      border: '1px solid rgba(15,23,42,0.06)',
      borderRadius: 24,
      padding: 28,
      boxShadow: '0 30px 60px -20px rgba(15,23,42,0.18)',
      width: '100%', maxWidth: 360,
      transition: 'opacity 220ms ease, transform 220ms ease',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
        <KMark size={32} />
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, color: '#0F172A' }}>
            {mode === 'login' ? copy.signInTitle : copy.signUpTitle}
          </div>
          <div style={{ fontSize: 12, color: '#64748B' }}>{copy.platform}</div>
        </div>
      </div>

      <div style={{
        display: 'flex', background: '#F1F5F9',
        borderRadius: 10, padding: 3, marginBottom: 16,
      }}>
        {ROLES.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRole(r)}
            style={{
              flex: 1,
              background: role === r ? '#2563EB' : 'transparent',
              color: role === r ? '#fff' : '#64748B',
              border: 'none', padding: '7px 0', borderRadius: 8,
              fontWeight: 600, fontSize: 12, fontFamily: 'inherit',
              cursor: 'pointer',
              boxShadow: role === r ? '0 1px 3px rgba(37,99,235,0.25)' : 'none',
              transition: 'background 150ms, color 150ms',
            }}
          >{copy.roles[r]}</button>
        ))}
      </div>

      <form onSubmit={handleSubmit} key={mode}>
        {mode === 'register' && (
          <input
            style={inp}
            type="text"
            placeholder={copy.fullName}
            value={fullName}
            onChange={(ev) => setFullName(ev.target.value)}
            required
            autoComplete="name"
          />
        )}
        <input
          style={inp}
          type="email"
          placeholder={copy.email}
          value={email}
          onChange={(ev) => setEmail(ev.target.value)}
          required
          autoComplete="email"
        />
        <input
          style={inp}
          type="password"
          placeholder={copy.password}
          value={password}
          onChange={(ev) => setPassword(ev.target.value)}
          required
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
        />
        {mode === 'register' && (
          <input
            style={inp}
            type="password"
            placeholder={copy.confirmPassword}
            value={confirmPassword}
            onChange={(ev) => setConfirmPassword(ev.target.value)}
            required
            autoComplete="new-password"
          />
        )}

        {error && (
          <div style={{
            fontSize: 12, color: '#DC2626', background: '#FEF2F2',
            border: '1px solid #FECACA', borderRadius: 6,
            padding: '8px 10px', marginBottom: 8,
          }}>
            {error}
          </div>
        )}

        {info && (
          <div style={{
            fontSize: 12, color: '#15803D', background: '#F0FDF4',
            border: '1px solid #BBF7D0', borderRadius: 6,
            padding: '8px 10px', marginBottom: 8,
          }}>
            {info}
          </div>
        )}

        {submitting && (
          <div style={{ fontSize: 12, color: '#64748B', textAlign: 'center', marginBottom: 8 }}>
            {copy.coldStart}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          style={{
            width: '100%', padding: '12px', borderRadius: 10, border: 'none',
            fontSize: 14, fontWeight: 700, fontFamily: 'inherit',
            cursor: submitting ? 'default' : 'pointer',
            opacity: submitting ? 0.7 : 1,
            background: '#2563EB', color: '#fff', marginTop: 4,
          }}
        >
          {submitting
            ? (mode === 'login' ? copy.signingIn : copy.signingUp)
            : (mode === 'login' ? copy.signIn : copy.signUp)}
        </button>
      </form>

      <div style={{
        height: 1, background: '#E2E8F0', margin: '16px 0 12px',
      }} />

      <div style={{ textAlign: 'center', fontSize: 12, color: '#94A3B8' }}>
        {mode === 'login' ? (
          <>
            {copy.noAccount}{' '}
            <button
              type="button"
              onClick={() => switchMode('register')}
              style={{
                background: 'none', border: 'none', padding: 0,
                color: '#2563EB', cursor: 'pointer', fontWeight: 600,
                fontFamily: 'inherit', fontSize: 'inherit',
              }}
            >{copy.registerLink}</button>
          </>
        ) : (
          <>
            {copy.hasAccount}{' '}
            <button
              type="button"
              onClick={() => switchMode('login')}
              style={{
                background: 'none', border: 'none', padding: 0,
                color: '#2563EB', cursor: 'pointer', fontWeight: 600,
                fontFamily: 'inherit', fontSize: 'inherit',
              }}
            >{copy.loginLink}</button>
          </>
        )}
      </div>

      <div style={{ textAlign: 'center', marginTop: 10, fontSize: 11, color: '#94A3B8', lineHeight: 1.45 }}>
        {copy.charter}
      </div>
    </div>
  );
}

function LoginPageInner() {
  const { user, loading } = useAuth();
  const [lang, setLang] = useState(readLoginLang);
  const [role, setRole] = useState('student');
  const [mode, setMode] = useState('login');
  const copy = LOGIN_COPY[lang];

  useEffect(() => {
    if (loading || !user) return;
    window.location.href = redirectForRole(user.role);
  }, [user, loading]);

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'linear-gradient(160deg, #FFF1E0 0%, #FAF7F2 40%, #EEF4FE 100%)',
        color: '#64748B', fontFamily: 'Inter, system-ui, sans-serif',
      }}
      >
        {copy.loading}
      </div>
    );
  }

  if (user) {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'linear-gradient(160deg, #FFF1E0 0%, #FAF7F2 40%, #EEF4FE 100%)',
        color: '#64748B', fontFamily: 'Inter, system-ui, sans-serif',
      }}
      >
        {copy.redirecting}
      </div>
    );
  }

  return (
    <div
      className="kp-landing kp-login-page"
      style={{
        minHeight: '100vh',
        position: 'relative',
        color: '#0f172a',
        background: 'linear-gradient(160deg, #FFF1E0 0%, #FAF7F2 40%, #EEF4FE 100%)',
        fontFamily: 'Inter, system-ui, sans-serif',
      }}
    >
      <div className="kp-bloom1" aria-hidden style={{
        position: 'absolute', top: '-10%', left: '-5%', width: 640, height: 640,
        background: 'radial-gradient(circle, #FED7AA 0%, rgba(254,215,170,0) 65%)',
        pointerEvents: 'none',
      }} />
      <div className="kp-bloom2" aria-hidden style={{
        position: 'absolute', top: '30%', right: '-8%', width: 560, height: 560,
        background: 'radial-gradient(circle, #BFDBFE 0%, rgba(191,219,254,0) 65%)',
        pointerEvents: 'none',
      }} />
      <div className="kp-bloom3" aria-hidden style={{
        position: 'absolute', bottom: '-15%', left: '30%', width: 520, height: 520,
        background: 'radial-gradient(circle, #A5F3FC 0%, rgba(165,243,252,0) 65%)',
        pointerEvents: 'none',
      }} />
      <div aria-hidden className="kp-login-dots" style={{
        position: 'absolute', inset: 0,
        backgroundImage: 'radial-gradient(rgba(15,23,42,.06) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
        maskImage: 'linear-gradient(to bottom, #000 0%, transparent 70%)',
        WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />

      <header className="kp-login-header" style={{
        position: 'relative', zIndex: 3, padding: '24px 40px',
        display: 'flex', alignItems: 'center', gap: 16,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <KMark size={36} />
          <span style={{ fontWeight: 900, fontSize: 22, letterSpacing: '-0.03em', color: '#0f172a' }}>Kapsul</span>
        </div>
        <div style={{ flex: 1 }} />
        <LangToggle lang={lang} setLang={setLang} />
      </header>

      <main className="kp-login-main" style={{
        position: 'relative', zIndex: 3, maxWidth: 1280,
        margin: '24px auto 0', padding: '0 40px 64px',
      }}>
        <div className="kp-login-inner">
          <div className="kp-login-hero-col">
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.25)',
              padding: '6px 14px', borderRadius: 9999,
              fontSize: 12, fontWeight: 600, marginBottom: 24, color: '#15803D',
            }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }} />
              {copy.eyebrow}
            </div>

            <h1 style={{
              margin: '0 0 22px', fontWeight: 800, fontSize: 'clamp(32px, 7vw, 56px)',
              lineHeight: 1.05, letterSpacing: '-0.03em', color: '#0f172a',
            }}>
              {copy.hero1}
              <br />
              <span style={{
                background: GRADIENT,
                WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
              }}>{copy.heroHighlight}</span>
              {' '}{copy.hero2}
            </h1>

            <p style={{
              margin: '0 0 28px', fontSize: 'clamp(15px, 2.5vw, 17px)',
              color: 'rgba(15,23,42,.7)', lineHeight: 1.6, maxWidth: 540,
            }}>{copy.sub}</p>

            <div className="kp-login-trust" style={{
              display: 'flex', gap: 24, fontSize: 13,
              color: 'rgba(15,23,42,.55)', flexWrap: 'wrap', marginBottom: 32,
            }}>
              {copy.trust.map((b) => (
                <div key={b} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Icons.Check size={14} style={{ color: '#10b981' }} />
                  {b}
                </div>
              ))}
            </div>

            <div className="kp-login-deployed" style={{
              padding: '20px 0 0',
              borderTop: '1px solid rgba(15,23,42,.06)',
            }}>
              <span style={{
                display: 'block', fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
                letterSpacing: '0.12em', color: '#94a3b8', marginBottom: 14,
              }}>{copy.deployed}</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 20px' }}>
                {copy.universities.map((u) => (
                  <span key={u} style={{
                    fontSize: 14, fontWeight: 600, color: 'rgba(15,23,42,.45)',
                  }}>{u}</span>
                ))}
              </div>
            </div>
          </div>

          <div className="kp-login-visual" style={{ position: 'relative' }}>
            <div className="kp-login-plexus" style={{
              position: 'absolute', top: -18, left: -18, right: 18, bottom: 18,
              background: 'linear-gradient(135deg, rgba(37,99,235,.06), rgba(249,115,22,.06))',
              border: '1px solid rgba(15,23,42,.06)', borderRadius: 28,
              backdropFilter: 'blur(8px)', padding: 24, zIndex: 1,
            }}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8,
                fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
                letterSpacing: '0.08em', color: '#475569',
              }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }} />
                {copy.matrix}
              </div>
              <Plexus />
            </div>

            <div className="kp-login-card-wrap">
              <LoginAuthCard
                lang={lang}
                copy={copy}
                role={role}
                setRole={setRole}
                mode={mode}
                setMode={setMode}
              />
            </div>
          </div>
        </div>
      </main>

      <style>{`
        .kp-login-inner {
          display: grid;
          grid-template-columns: 1.15fr 1fr;
          gap: 60px;
          align-items: center;
        }
        .kp-login-card-wrap {
          position: relative;
          z-index: 2;
          margin-top: 90px;
          margin-left: 24px;
          display: flex;
          justify-content: center;
        }
        @media (max-width: 768px) {
          .kp-login-header { padding: 16px 20px !important; }
          .kp-login-main { padding: 0 20px 40px !important; margin-top: 8px !important; }
          .kp-login-hero-col { display: none !important; }
          .kp-login-plexus { display: none !important; }
          .kp-login-dots { display: none !important; }
          .kp-bloom1, .kp-bloom2, .kp-bloom3 { display: none !important; }
          .kp-login-inner {
            grid-template-columns: 1fr !important;
            gap: 0 !important;
          }
          .kp-login-card-wrap {
            margin: 0 !important;
            max-width: 100%;
          }
        }
      `}</style>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthProvider>
      <LoginPageInner />
    </AuthProvider>
  );
}
