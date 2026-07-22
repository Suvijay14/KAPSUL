import { createContext, useContext, useState, useEffect, useCallback, useLayoutEffect } from 'react';
import { buildApiUrl, fetchJson, resolveApiBase } from '../api-base.js';
import { getAuthHeaders, invalidateAuthCaches, setApiAuthToken } from '../chat-mvp/api.js';
import { fetchStudentProfile, profileFromUser } from '../onboarding/onboardingApi.js';
import { noteApiSuccess, probeBackendHealth } from '../backendWarming.js';
import { withColdStartRetry } from '../chat-mvp/reconnectErrors.js';

const AuthContext = createContext(null);

function applySession(setToken, setUser, setProfile, data) {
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
  const user = normalizeUser(data);
  setUser(user);
  setProfile(profileFromUser(user));
}

function normalizeUser(data) {
  if (!data) return null;
  return {
    id: data.id || data.user_id,
    email: data.email,
    full_name: data.full_name,
    role: data.role,
    onboarding_completed: data.onboarding_completed === true,
    onboarding_skipped: data.onboarding_skipped === true,
    onboarding_completed_at: data.onboarding_completed_at ?? null,
    onboarding_goal: data.onboarding_goal ?? data.declared_goal ?? null,
    onboarding_level: data.onboarding_level ?? data.initial_confidence ?? null,
    helper_mode_enabled: data.helper_mode_enabled !== false,
    dismissed_tips: Array.isArray(data.dismissed_tips) ? data.dismissed_tips : [],
    fiche_signals_enabled: data.fiche_signals_enabled === true,
  };
}

async function loadProfile(userId, token, setProfile, setProfileLoading) {
  if (!userId || !token) {
    setProfile(null);
    setProfileLoading(false);
    return;
  }
  setProfileLoading(true);
  try {
    const data = await fetchStudentProfile(userId, token);
    setProfile(data);
  } catch {
    /* keep auth/me profile snapshot on transient failure */
  } finally {
    setProfileLoading(false);
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [token, setToken] = useState(() => localStorage.getItem('kapsul_token') || '');
  const [loading, setLoading] = useState(true);

  useLayoutEffect(() => {
    setApiAuthToken(token);
  }, [token]);

  useEffect(() => {
    probeBackendHealth().catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    const storedToken = localStorage.getItem('kapsul_token') || '';
    if (!storedToken) {
      setLoading(false);
      setProfile(null);
      setProfileLoading(false);
      return undefined;
    }
    setApiAuthToken(storedToken);
    const meHeaders = { Authorization: `Bearer ${storedToken}` };

    const fetchMe = async () => {
      const { res, data } = await fetchJson('/api/v1/auth/me', { headers: meHeaders }, 90000);
      if (res.ok) {
        noteApiSuccess();
        return { res, data };
      }
      if (res.status >= 500) {
        const err = new Error(`auth/me ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return { res, data };
    };

    withColdStartRetry(fetchMe)
      .then(async ({ res, data }) => {
        if (cancelled) return;
        if (res.ok) {
          setToken(storedToken);
          const normalized = normalizeUser(data);
          setUser(normalized);
          setProfile(profileFromUser(normalized));
          await loadProfile(normalized.id, storedToken, setProfile, setProfileLoading);
          return;
        }
        if (res.status === 401 || res.status === 403) {
          const retry = await fetchJson('/api/v1/auth/me', { headers: meHeaders }, 90000);
          if (cancelled) return;
          if (retry.res.ok) {
            setToken(storedToken);
            const normalized = normalizeUser(retry.data);
            setUser(normalized);
            setProfile(profileFromUser(normalized));
            await loadProfile(normalized.id, storedToken, setProfile, setProfileLoading);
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
    setProfile(null);
    setProfileLoading(false);
    setToken('');
    setApiAuthToken('');
    localStorage.removeItem('kapsul_token');
    localStorage.removeItem('kapsul-demo-mode');
    invalidateAuthCaches();
  }

  async function register(email, password, fullName, institution = '', role = 'student') {
    const { res, data } = await fetchJson('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
        full_name: fullName,
        institution,
        role,
      }),
    });
    if (!res.ok) throw new Error(data.detail || 'Inscription échouée');
    applySession(setToken, setUser, setProfile, data);
    await loadProfile(data.user_id, data.token, setProfile, setProfileLoading);
    return data;
  }

  async function login(email, password) {
    const { res, data } = await fetchJson('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error(data.detail || 'Connexion échouée');
    applySession(setToken, setUser, setProfile, data);
    await loadProfile(data.user_id, data.token, setProfile, setProfileLoading);
    return data;
  }

  async function logout() {
    if (token) {
      fetch(buildApiUrl('/api/v1/auth/logout'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    clearAuth();
  }

  function authFetch(url, options = {}) {
    return fetch(buildApiUrl(url), {
      ...options,
      headers: getAuthHeaders(options.headers || {}),
    });
  }

  const refreshProfile = useCallback(async () => {
    if (!user?.id || !token) return;
    await loadProfile(user.id, token, setProfile, setProfileLoading);
  }, [user?.id, token]);

  return (
    <AuthContext.Provider value={{
      user,
      profile,
      profileLoading,
      token,
      loading,
      register,
      login,
      logout,
      authFetch,
      clearAuth,
      setProfile,
      refreshProfile,
    }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
