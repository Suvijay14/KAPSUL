/**
 * Admin analytics API — bearer-authenticated /api/v1/admin/* endpoints.
 */
import { getAuthHeaders } from '../chat-mvp/api.js';
import { buildApiUrl } from '../api-base.js';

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
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    return res.text();
  }
  return res.json();
}

const PERIOD_MAP = {
  "Aujourd'hui": 'today',
  'Cette semaine': 'week',
  'Ce mois': 'month',
  'Ce semestre': 'semester',
};

export function periodToQuery(periodLabel) {
  return PERIOD_MAP[periodLabel] || 'week';
}

function withPeriod(path, periodLabel) {
  const p = periodToQuery(periodLabel);
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}period=${encodeURIComponent(p)}`;
}

/** GET /api/v1/admin/kpis */
export function fetchKPIs(period = 'week') {
  const q = typeof period === 'string' && PERIOD_MAP[period]
    ? withPeriod('/api/v1/admin/kpis', period)
    : `/api/v1/admin/kpis?period=${encodeURIComponent(period)}`;
  return adminFetch(q);
}

/** GET /api/v1/admin/activity */
export function fetchActivitySeries(period = 'week') {
  const q = typeof period === 'string' && PERIOD_MAP[period]
    ? withPeriod('/api/v1/admin/activity', period)
    : `/api/v1/admin/activity?period=${encodeURIComponent(period)}`;
  return adminFetch(q);
}

/** GET /api/v1/admin/agent-distribution */
export function fetchAgentDistribution(period = 'week') {
  const q = typeof period === 'string' && PERIOD_MAP[period]
    ? withPeriod('/api/v1/admin/agent-distribution', period)
    : `/api/v1/admin/agent-distribution?period=${encodeURIComponent(period)}`;
  return adminFetch(q);
}

/** GET /api/v1/admin/funnel */
export function fetchFunnel(period = 'week') {
  const q = typeof period === 'string' && PERIOD_MAP[period]
    ? withPeriod('/api/v1/admin/funnel', period)
    : `/api/v1/admin/funnel?period=${encodeURIComponent(period)}`;
  return adminFetch(q);
}

/** GET /api/v1/admin/agent-usage-per-course */
export function fetchAgentUsageByCourse(period = 'week') {
  const q = typeof period === 'string' && PERIOD_MAP[period]
    ? withPeriod('/api/v1/admin/agent-usage-per-course', period)
    : `/api/v1/admin/agent-usage-per-course?period=${encodeURIComponent(period)}`;
  return adminFetch(q);
}

/** GET /api/v1/admin/activity/heatmap */
export function fetchHeatmap() {
  return adminFetch('/api/v1/admin/activity/heatmap');
}

/** GET /api/v1/admin/tools/usage */
export function fetchTopDocuments() {
  return adminFetch('/api/v1/admin/tools/usage');
}

/** GET /api/v1/admin/alerts */
export function fetchAlerts() {
  return adminFetch('/api/v1/admin/alerts');
}

/** GET /api/v1/admin/notifications/count */
export function fetchNotificationsCount() {
  return adminFetch('/api/v1/admin/notifications/count');
}

/** GET /api/v1/admin/technical-file */
export function fetchTechnicalFile() {
  return adminFetch('/api/v1/admin/technical-file');
}

/** Retention from technical-file payload */
export async function fetchRetentionPolicy() {
  const data = await fetchTechnicalFile();
  return data?.retention || null;
}

/** GET /api/v1/admin/referentiel via technical-file sections */
export async function fetchReferentielMesure() {
  const data = await fetchTechnicalFile();
  return data?.referentiel || data?.sections || null;
}

/** GET /api/v1/admin/integrations */
export function fetchIntegrations() {
  return adminFetch('/api/v1/admin/integrations');
}

/** GET /api/v1/admin/mode-rules */
export function fetchAiRules() {
  return adminFetch('/api/v1/admin/mode-rules');
}

/** POST /api/v1/admin/mode-rules */
export function createAiRule(body) {
  return adminFetch('/api/v1/admin/mode-rules', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** GET /api/v1/admin/supports */
export function fetchSupports() {
  return adminFetch('/api/v1/admin/supports');
}

/** GET /api/v1/admin/roles */
export function fetchRoles() {
  return adminFetch('/api/v1/admin/roles');
}

/** GET /api/v1/admin/users/kpis */
export function fetchUsersKpis() {
  return adminFetch('/api/v1/admin/users/kpis');
}

/** GET /api/v1/admin/classes */
export function fetchClasses() {
  return adminFetch('/api/v1/admin/classes');
}

/** GET /api/v1/admin/groups */
export function fetchGroups() {
  return adminFetch('/api/v1/admin/groups');
}

/** GET /api/v1/admin/progression */
export function fetchProgression(classId) {
  const q = classId ? `?class_id=${encodeURIComponent(classId)}` : '';
  return adminFetch(`/api/v1/admin/progression${q}`);
}

/** GET /api/v1/admin/revisions */
export function fetchRevisions() {
  return adminFetch('/api/v1/admin/revisions');
}

/** GET /api/v1/admin/evaluations */
export function fetchEvaluations() {
  return adminFetch('/api/v1/admin/evaluations');
}

/** GET /api/v1/admin/ai-activity */
export function fetchAiActivity(classId) {
  const q = classId ? `?class_id=${encodeURIComponent(classId)}` : '';
  return adminFetch(`/api/v1/admin/ai-activity${q}`);
}

/** GET /api/v1/admin/usage/tokens */
export function fetchTokenUsage() {
  return adminFetch('/api/v1/admin/usage/tokens');
}

/** GET /api/v1/admin/reports/export */
export function exportReport(type) {
  return adminFetch(`/api/v1/admin/reports/export?type=${encodeURIComponent(type)}`);
}
