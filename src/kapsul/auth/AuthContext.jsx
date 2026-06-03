import { createContext, useContext, useState, useEffect } from 'react';

const BASE = import.meta.env.VITE_API_BASE ?? '';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [token,   setToken]   = useState(() => localStorage.getItem('kapsul_token') || '');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) { setLoading(false); return; }
    fetch(`${BASE}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(r => r.ok ? r.json() : null)
      .then(u => { if (u) setUser(u); else clearAuth(); })
      .catch(() => clearAuth())
      .finally(() => setLoading(false));
  }, []);

  function clearAuth() {
    setUser(null);
    setToken('');
    localStorage.removeItem('kapsul_token');
  }

  async function register(email, password, fullName, institution = '') {
    const res = await fetch(`${BASE}/api/v1/auth/register`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email, password, full_name: fullName, institution }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Inscription échouée');
    localStorage.setItem('kapsul_token', data.token);
    setToken(data.token);
    setUser({
      id: data.user_id,
      email: data.email,
      full_name: data.full_name,
      role: data.role,
    });
    return data;
  }

  async function login(email, password) {
    const res = await fetch(`${BASE}/api/v1/auth/login`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Connexion échouée');
    localStorage.setItem('kapsul_token', data.token);
    setToken(data.token);
    setUser({
      id: data.user_id,
      email: data.email,
      full_name: data.full_name,
      role: data.role,
    });
    return data;
  }

  async function logout() {
    if (token) {
      fetch(`${BASE}/api/v1/auth/logout`, {
        method:  'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    clearAuth();
  }

  function authFetch(url, options = {}) {
    return fetch(`${BASE}${url}`, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, register, login, logout, authFetch, clearAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
