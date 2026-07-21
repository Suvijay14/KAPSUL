import { getAuthHeaders } from '../../chat-mvp/api.js';
import { buildApiUrl } from '../../api-base.js';

export { getAuthHeaders };

const DEV = import.meta.env.DEV;

async function adminFetch(path, options = {}) {
  const url = buildApiUrl(path);
  const headers = {
    Accept: 'application/json',
    ...getAuthHeaders(),
    ...(options.headers || {}),
  };

  if (DEV) {
    const authHeader = headers.Authorization || headers.authorization || '';
    console.debug('[kapsul/admin] adminFetch', {
      path,
      hasAuthorization: Boolean(authHeader && String(authHeader).trim()),
    });
  }

  let res;
  try {
    res = await fetch(url, {
      ...options,
      headers,
    });
  } catch (networkErr) {
    const error = new Error(networkErr?.message || 'Erreur réseau');
    error.status = 0;
    error.isNetworkError = true;
    throw error;
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const message = err.detail || `HTTP ${res.status}`;
    const error = new Error(typeof message === 'string' ? message : 'Request failed');
    error.status = res.status;
    throw error;
  }
  if (res.status === 204) return null;
  return res.json();
}

/** GET /api/v1/admin/classes */
export function fetchAdminClasses() {
  return adminFetch('/api/v1/admin/classes');
}

/** GET /api/v1/admin/students */
export function fetchAdminStudents() {
  return adminFetch('/api/v1/admin/students');
}

/** PATCH /api/v1/admin/students/{user_id}/disable */
export function disableAdminStudent(userId) {
  return adminFetch(`/api/v1/admin/students/${encodeURIComponent(userId)}/disable`, { method: 'PATCH' });
}

/** PATCH /api/v1/admin/students/{user_id}/enable */
export function enableAdminStudent(userId) {
  return adminFetch(`/api/v1/admin/students/${encodeURIComponent(userId)}/enable`, { method: 'PATCH' });
}

/** DELETE /api/v1/admin/students/{user_id} */
export function deleteAdminStudent(userId) {
  return adminFetch(`/api/v1/admin/students/${encodeURIComponent(userId)}`, { method: 'DELETE' });
}

/** GET /api/v1/admin/students/{user_id}/sessions */
export function fetchAdminStudentSessions(userId) {
  return adminFetch(`/api/v1/admin/students/${encodeURIComponent(userId)}/sessions`);
}

/** GET /api/v1/admin/learning-pulse */
export function fetchAdminLearningPulse() {
  return adminFetch('/api/v1/admin/learning-pulse');
}

/** GET /api/v1/admin/activity/heatmap */
export function fetchAdminActivityHeatmap() {
  return adminFetch('/api/v1/admin/activity/heatmap');
}

/** GET /api/v1/admin/tools/usage */
export function fetchAdminToolsUsage() {
  return adminFetch('/api/v1/admin/tools/usage');
}

/** GET /api/v1/admin/privacy/status */
export function fetchAdminPrivacyStatus() {
  return adminFetch('/api/v1/admin/privacy/status');
}

/** GET /api/v1/admin/notifications */
export function fetchAdminNotifications() {
  return adminFetch('/api/v1/admin/notifications');
}

/** GET /api/v1/admin/search */
export function fetchAdminSearch(query, params = {}) {
  const q = new URLSearchParams({ q: query, ...params });
  return adminFetch(`/api/v1/admin/search?${q}`);
}

/** GET /api/v1/admin/dropout */
export function fetchAdminDropout() {
  return adminFetch('/api/v1/admin/dropout');
}

/** GET /api/v1/admin/live-users */
export function fetchAdminLiveUsers() {
  return adminFetch('/api/v1/admin/live-users');
}

/** GET /api/v1/admin/usage/tokens */
export function fetchAdminTokenUsage() {
  return adminFetch('/api/v1/admin/usage/tokens');
}

/** POST /api/v1/admin/notify-professor */
export function notifyProfessor(body) {
  return adminFetch('/api/v1/admin/notify-professor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** POST /api/v1/admin/integrations/{integration_id}/enable */
export function enableAdminIntegration(integrationId) {
  return adminFetch(
    `/api/v1/admin/integrations/${encodeURIComponent(integrationId)}/enable`,
    { method: 'POST' },
  );
}

/** POST /api/v1/admin/integrations/{integration_id}/disable */
export function disableAdminIntegration(integrationId) {
  return adminFetch(
    `/api/v1/admin/integrations/${encodeURIComponent(integrationId)}/disable`,
    { method: 'POST' },
  );
}
