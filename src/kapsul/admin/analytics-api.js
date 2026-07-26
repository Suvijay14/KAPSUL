/**
 * Admin analytics API — bearer-authenticated /api/v1/admin/* endpoints.
 */
import { getAuthHeaders } from '../chat-mvp/api.js';
import { buildApiUrl } from '../api-base.js';

const DEV = import.meta.env.DEV;

const ADMIN_FETCH_401_RETRY_DELAY_MS = 1000;

async function adminFetch(path, options = {}, retryAttempt = 0) {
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
      retryAttempt,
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
    if (res.status === 401 && retryAttempt === 0) {
      await new Promise((resolve) => {
        setTimeout(resolve, ADMIN_FETCH_401_RETRY_DELAY_MS);
      });
      return adminFetch(path, options, retryAttempt + 1);
    }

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

const PERIOD_LABEL_MAP = {
  "Aujourd'hui": 'today',
  'Cette semaine': 'week',
  'Ce mois': 'month',
  'Ce semestre': 'semester',
};

const CANONICAL_PERIODS = new Set(['today', 'week', 'month', 'semester']);

export function periodToQuery(periodLabel) {
  const raw = (periodLabel || '').trim();
  if (CANONICAL_PERIODS.has(raw)) return raw;
  return PERIOD_LABEL_MAP[raw] || 'week';
}

function withPeriod(path, periodLabel) {
  const p = periodToQuery(periodLabel);
  const sep = path.includes('?') ? '&' : '?';
  return `${path}${sep}period=${encodeURIComponent(p)}`;
}

/** GET /api/v1/admin/kpis */
export function fetchKPIs(period = 'week') {
  return adminFetch(withPeriod('/api/v1/admin/kpis', period));
}

/** GET /api/v1/admin/activity */
export function fetchActivitySeries(period = 'week') {
  return adminFetch(withPeriod('/api/v1/admin/activity', period));
}

/** GET /api/v1/admin/agent-distribution */
export function fetchAgentDistribution(period = 'week') {
  return adminFetch(withPeriod('/api/v1/admin/agent-distribution', period));
}

/** GET /api/v1/admin/funnel */
export function fetchFunnel(period = 'week') {
  return adminFetch(withPeriod('/api/v1/admin/funnel', period));
}

/** GET /api/v1/admin/agent-usage-per-course */
export function fetchAgentUsageByCourse(period = 'week') {
  return adminFetch(withPeriod('/api/v1/admin/agent-usage-per-course', period));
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

/** PATCH /api/v1/admin/mode-rules/{id} */
export function updateAiRule(ruleId, body) {
  return adminFetch(`/api/v1/admin/mode-rules/${encodeURIComponent(ruleId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** POST /api/v1/admin/mode-rules/{id}/deactivate */
export function deactivateAiRule(ruleId) {
  return adminFetch(`/api/v1/admin/mode-rules/${encodeURIComponent(ruleId)}/deactivate`, {
    method: 'POST',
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

/** GET /api/v1/admin/students — student roster for admin Users page */
export function fetchAdminStudents() {
  return adminFetch('/api/v1/admin/students');
}

/** GET /api/v1/admin/students/{user_id}/sessions */
export function fetchStudentSessions(userId) {
  return adminFetch(`/api/v1/admin/students/${encodeURIComponent(userId)}/sessions`);
}

/** GET /api/learning-events — recent events for a student (admin may query any user) */
export function fetchLearningEvents(userId, { limit = 100, courseId } = {}) {
  const params = new URLSearchParams({ user_id: userId, limit: String(Math.min(limit, 100)) });
  if (courseId) params.set('course_id', courseId);
  return adminFetch(`/api/learning-events?${params}`);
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
export function exportReport(type, lang) {
  let path = `/api/v1/admin/reports/export?type=${encodeURIComponent(type)}`;
  if (lang) path += `&lang=${encodeURIComponent(lang)}`;
  return adminFetch(path);
}

/** GET /api/v1/admin/students/{user_id}/fiche/competencies */
export function fetchStudentFicheCompetencies(userId, { periodStart, periodEnd } = {}) {
  const params = new URLSearchParams();
  if (periodStart) params.set('period_start', `${periodStart}T00:00:00Z`);
  if (periodEnd) params.set('period_end', `${periodEnd}T23:59:59Z`);
  const q = params.toString();
  return adminFetch(
    `/api/v1/admin/students/${encodeURIComponent(userId)}/fiche/competencies${q ? `?${q}` : ''}`,
  );
}

/** GET /api/v1/admin/students/{user_id}/fiche — audit logged server-side (W3.7) */
export function fetchStudentFiche(userId, { competencyId, periodStart, periodEnd } = {}) {
  const params = new URLSearchParams();
  if (competencyId) params.set('competency_id', competencyId);
  if (periodStart) params.set('period_start', `${periodStart}T00:00:00Z`);
  if (periodEnd) params.set('period_end', `${periodEnd}T23:59:59Z`);
  const q = params.toString();
  return adminFetch(
    `/api/v1/admin/students/${encodeURIComponent(userId)}/fiche${q ? `?${q}` : ''}`,
  );
}

/** POST /api/v1/admin/fiche-configurations/{id}/validate */
export function validateFicheConfiguration(configId, { decision, note }) {
  return adminFetch(
    `/api/v1/admin/fiche-configurations/${encodeURIComponent(configId)}/validate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, note: note || null }),
    },
  );
}
