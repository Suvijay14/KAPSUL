import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { buildApiUrl, fetchJson } from '../api-base.js';
import { syncOnboardingPending } from '../student/onboardingStorage.js';

const AuthContext = createContext(null);

function applySession(setToken, setUser, data) {
  localStorage.setItem('kapsul_token', data.token);
  setToken(data.token);
  setUser({
    id: data.user_id,
    email: data.email,
    full_name: data.full_name,
    role: data.role,
    onboarding_completed: data.onboarding_completed === true,
    onboarding_skipped: data.onboarding_skipped === true,
  });
  syncOnboardingPending(data.onboarding_completed === true);
}

function normalizeUser(data) {
  if (!data) return null;
  const user = {
    id: data.id || data.user_id,
    email: data.email,
    full_name: data.full_name,
    role: data.role,
    onboarding_completed: data.onboarding_completed === true,
    onboarding_skipped: data.onboarding_skipped === true,
  };
  syncOnboardingPending(user.onboarding_completed);
  return user;
}

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [token,   setToken]   = useState(() => localStorage.getItem('kapsul_token') || '');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) { setLoading(false); return; }
    fetchJson('/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    }, 30000)
      .then(({ res, data }) => { if (res.ok) setUser(normalizeUser(data)); else clearAuth(); })
      .catch(() => clearAuth())
      .finally(() => setLoading(false));
  }, []);

  function clearAuth() {
    setUser(null);
    setToken('');
    localStorage.removeItem('kapsul_token');
    localStorage.removeItem('kapsul-demo-mode');
  }

  async function register(email, password, fullName, institution = '') {
    const { res, data } = await fetchJson('/api/v1/auth/register', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email, password, full_name: fullName, institution }),
    });
    if (!res.ok) throw new Error(data.detail || 'Inscription échouée');
    applySession(setToken, setUser, data);
    return data;
  }

  async function login(email, password) {
    const { res, data } = await fetchJson('/api/v1/auth/login', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error(data.detail || 'Connexion échouée');
    applySession(setToken, setUser, data);
    return data;
  }

  async function logout() {
    if (token) {
      fetch(buildApiUrl('/api/v1/auth/logout'), {
        method:  'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    clearAuth();
  }

  function authFetch(url, options = {}) {
    return fetch(buildApiUrl(url), {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });
  }

  const updateOnboardingFlags = useCallback(({ completed, skipped }) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = {
        ...prev,
        onboarding_completed: completed === true,
        onboarding_skipped: skipped === true,
      };
      syncOnboardingPending(next.onboarding_completed);
      return next;
    });
  }, []);

  return (
    <AuthContext.Provider value={{
      user, token, loading, register, login, logout, authFetch, clearAuth, updateOnboardingFlags,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
