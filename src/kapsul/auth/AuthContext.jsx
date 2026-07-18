import { createContext, useContext, useState, useEffect, useCallback, useLayoutEffect } from 'react';
import { buildApiUrl, fetchJson, resolveApiBase } from '../api-base.js';
import { getAuthHeaders, invalidateAuthCaches, setApiAuthToken } from '../chat-mvp/api.js';
import { syncOnboardingPending } from '../student/onboardingStorage.js';

const AuthContext = createContext(null);

function applySession(setToken, setUser, data) {
  const sessionToken = (data?.token || '').trim();
  if (!sessionToken) {
    throw new Error('Connexion échouée — le serveur n\'a pas renvoyé de jeton.');
  }
  invalidateAuthCaches();
  try {
    localStorage.setItem('kapsul_token', sessionToken);
  } catch {
    throw new Error(
      'Impossible d\'enregistrer la session dans le navigateur. '
      + 'Désactivez la navigation privée ou autorisez le stockage local.',
    );
  }
  setApiAuthToken(sessionToken);
  setToken(sessionToken);
  setUser({
    id: data.user_id,
    email: data.email,
    full_name: data.full_name,
    role: data.role,
    onboarding_completed: data.onboarding_completed === true,
    onboarding_skipped: data.onboarding_skipped === true,
  });
  syncOnboardingPending(isOnboardingDone(data));
}

function isOnboardingDone(flags) {
  return flags?.onboarding_completed === true || flags?.onboarding_skipped === true;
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
  syncOnboardingPending(isOnboardingDone(user));
  return user;
}

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [token,   setToken]   = useState(() => localStorage.getItem('kapsul_token') || '');
  const [loading, setLoading] = useState(true);

  useLayoutEffect(() => {
    setApiAuthToken(token);
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    const storedToken = localStorage.getItem('kapsul_token') || '';
    if (!storedToken) {
      setLoading(false);
      return undefined;
    }
    setApiAuthToken(storedToken);
    const meHeaders = { Authorization: `Bearer ${storedToken}` };
    fetchJson('/api/v1/auth/me', { headers: meHeaders }, 90000)
      .then(async ({ res, data }) => {
        if (cancelled) return;
        if (res.ok) {
          setToken(storedToken);
          setUser(normalizeUser(data));
          return;
        }
        // Retry once before wiping — Hub fan-out / cold Supabase can flake a single verify.
        if (res.status === 401 || res.status === 403) {
          const retry = await fetchJson('/api/v1/auth/me', { headers: meHeaders }, 90000);
          if (cancelled) return;
          if (retry.res.ok) {
            setToken(storedToken);
            setUser(normalizeUser(retry.data));
            return;
          }
          if (retry.res.status === 401 || retry.res.status === 403) {
            console.warn('[kapsul] auth/me rejected token', {
              status: retry.res.status,
              apiBase: resolveApiBase() || '(same-origin /api proxy)',
              pageOrigin: typeof window !== 'undefined' ? window.location.origin : '',
            });
            clearAuth();
          }
        }
      })
      .catch(() => { /* keep token on transient network errors */ })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  function clearAuth() {
    setUser(null);
    setToken('');
    setApiAuthToken('');
    localStorage.removeItem('kapsul_token');
    localStorage.removeItem('kapsul-demo-mode');
    invalidateAuthCaches();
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
    // Shared header path with apiFetch — never rely on a possibly-stale React token alone.
    return fetch(buildApiUrl(url), {
      ...options,
      headers: getAuthHeaders(options.headers || {}),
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
      syncOnboardingPending(isOnboardingDone(next));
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
