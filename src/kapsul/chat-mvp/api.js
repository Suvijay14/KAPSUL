import { resolveApiBase } from '../api-base.js';
import { getCached, invalidateCache } from '../requestCache.js';
import { notifyLearningUpdated } from '../learningNotify.js';
import { noteApiSuccess } from '../backendWarming.js';
import { withColdStartRetry } from './reconnectErrors.js';

const CHAT_TIMEOUT_MS = 180000;
/** Client-side cap for library chat sends — server may allow longer synthesis windows. */
const CHAT_CLIENT_TIMEOUT_MS = 60000;
const LIBRARY_TIMEOUT_MS = 45000;
const LEARNING_EVENT_TIMEOUT_MS = 30000;
const ADMIN_KEY = import.meta.env.VITE_ADMIN_KEY || '';

const API_SETUP_HINT =
  'Configure the API: set VITE_API_BASE to your Render URL (e.g. https://kapsul.onrender.com) in Vercel env vars, or use vercel.json /api proxy.';

function formatApiError(body, fallback, status) {
  if (!body) return fallback;
  const d = body.detail;
  if (typeof d === 'string') {
    if (status === 404 && d === 'Not Found') {
      return 'Add-files API is outdated. Stop and restart: npm run dev:api';
    }
    if (status === 404 && d === 'Session not found') {
      return 'Session expired (API was restarted). Use “New files” to start again.';
    }
    return d;
  }
  if (Array.isArray(d)) return d.map((x) => x.msg || x.message || JSON.stringify(x)).join('; ');
  return fallback;
}

function getApiBase() {
  return resolveApiBase();
}

function buildApiUrl(path) {
  const base = getApiBase();
  const p = path.startsWith('/') ? path : `/${path}`;
  return base ? `${base}${p}` : p;
}

/** Normalize enabled source ids for query param + request body. */
export function normalizeEnabledSources(sources) {
  if (!sources) return [];
  const list = Array.isArray(sources) ? sources : [];
  return list.map((s) => String(s).trim()).filter(Boolean);
}

function chatPathWithDataSources(path, enabledSources) {
  const selected = normalizeEnabledSources(enabledSources);
  if (!selected.length) return path;
  const params = new URLSearchParams({ data_sources: selected.join(',') });
  return `${path}?${params.toString()}`;
}

async function parseJsonResponse(res, fallbackLabel) {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) {
    const snippet = (await res.text()).slice(0, 80).toLowerCase();
    if (snippet.includes('<!doctype') || snippet.includes('<html')) {
      throw new Error(
        `${fallbackLabel}: received the web app instead of the API. ${API_SETUP_HINT}`,
      );
    }
    throw new Error(`${fallbackLabel}: expected JSON from API. ${API_SETUP_HINT}`);
  }
  try {
    return await res.json();
  } catch {
    throw new Error(
      `${fallbackLabel}: invalid JSON from API. ${API_SETUP_HINT}`,
    );
  }
}

let runtimeAuthToken = '';

/** Set by AuthContext once session is restored — avoids races with localStorage reads. */
export function setApiAuthToken(token) {
  runtimeAuthToken = (token || '').trim();
}

export function getApiAuthToken() {
  return runtimeAuthToken
    || (typeof localStorage !== 'undefined' && (
      localStorage.getItem('kapsul_token')
      || localStorage.getItem('token')
    ))
    || (typeof sessionStorage !== 'undefined' && (
      sessionStorage.getItem('kapsul_token')
      || sessionStorage.getItem('token')
    ))
    || '';
}

/** Scope GET caches to the active bearer token (prefix changes on each login). */
function authCacheScope() {
  const token = getApiAuthToken();
  return token ? token.slice(0, 12) : 'anon';
}

/** Clear user-scoped GET caches after login/logout so stale rows never leak across sessions. */
export function invalidateAuthCaches() {
  invalidateCache('library-sessions');
  invalidateCache('learning-state:');
  invalidateCache('weakness:');
  invalidateCache('orchestrator:');
}

function logAuthFailure(context, { status, url, hadToken }) {
  console.warn(`[kapsul] ${context} auth failed`, {
    status,
    url,
    apiBase: resolveApiBase() || '(same-origin /api proxy)',
    pageOrigin: typeof window !== 'undefined' ? window.location.origin : '',
    hadToken,
  });
}

/** Normalize Headers | plain object so Authorization is never dropped (Safari-safe). */
function normalizeHeaderBag(extra) {
  if (!extra) return {};
  if (typeof Headers !== 'undefined' && extra instanceof Headers) {
    const out = {};
    extra.forEach((value, key) => { out[key] = value; });
    return out;
  }
  return { ...extra };
}

export function getAuthHeaders(extra = {}) {
  const base = normalizeHeaderBag(extra);
  const token = getApiAuthToken();
  if (!token) return base;
  return { ...base, Authorization: `Bearer ${token}` };
}

export function getAdminHeaders(extra = {}) {
  const headers = normalizeHeaderBag(extra);
  if (ADMIN_KEY) headers['X-Admin-Key'] = ADMIN_KEY;
  return headers;
}

async function apiFetch(url, options = {}) {
  const { timeoutMs, ...fetchOptions } = options;
  const fullUrl = buildApiUrl(url);
  const headers = getAuthHeaders(fetchOptions.headers || {});
  const controller = timeoutMs ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(fullUrl, {
      ...fetchOptions,
      headers,
      signal: controller ? controller.signal : fetchOptions.signal,
    });
    if (res.ok) noteApiSuccess();
    return res;
  } catch (err) {
    if (err?.name === 'AbortError') {
      // Caller-owned signal (e.g. streamLibraryChat) — preserve AbortError.
      if (fetchOptions.signal) throw err;
      const timeoutErr = new Error('TIMEOUT');
      timeoutErr.isTimeout = true;
      timeoutErr.message = 'Le serveur met trop de temps à répondre (démarrage en cours). Réessayez dans quelques secondes.';
      throw timeoutErr;
    }
    const msg = err?.message || '';
    if (msg.includes('pattern') || msg.includes('valid URL')) {
      throw new Error(
        `Invalid API URL "${fullUrl}". ${API_SETUP_HINT}`,
      );
    }
    const base = getApiBase();
    if (base) {
      throw new Error(`Cannot reach the API at ${base}. Check that Render is running.`);
    }
    throw new Error(
      'Cannot reach the API server. Start it in a second terminal: npm run dev:api',
    );
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function checkApiHealth() {
  const res = await apiFetch('/api/health');
  if (!res.ok) {
    throw new Error(
      getApiBase()
        ? `API health check failed (${res.status}). Check Render logs.`
        : 'API server is not running. In a second terminal, run: npm run dev:api',
    );
  }
  const data = await parseJsonResponse(res, 'Health check');
  if (!data.mistral) throw new Error('MISTRAL_API_KEY missing on server. Check .env.local');
  return data;
}

export async function uploadFiles(files) {
  await checkApiHealth();
  const form = new FormData();
  files.forEach((f) => form.append('files', f));
  const res = await apiFetch('/api/upload', { method: 'POST', body: form });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = formatApiError(err, `Upload failed (${res.status})`, res.status);
    if (res.status === 500 && msg === 'Internal Server Error') {
      throw new Error(
        'Upload timed out or the server crashed. Restart npm run dev:api, then try again.',
      );
    }
    throw new Error(msg);
  }
  return parseJsonResponse(res, 'Upload');
}

export async function addFilesToSession(sessionId, files) {
  await checkApiHealth();
  const form = new FormData();
  files.forEach((f) => form.append('files', f));
  const res = await apiFetch(`/api/session/${sessionId}/add-files`, { method: 'POST', body: form });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(formatApiError(err, `Add files failed (${res.status})`, res.status));
  }
  return res.json();
}

export async function getSession(sessionId) {
  const res = await apiFetch(`/api/session/${sessionId}`);
  if (!res.ok) throw new Error('Session not found');
  return res.json();
}

export async function generateKnowledgeMap(sessionId) {
  const res = await apiFetch(`/api/session/${sessionId}/generate-knowledge-map`, {
    method: 'POST',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(formatApiError(err, `Knowledge map generation failed (${res.status})`, res.status));
  }
  return parseJsonResponse(res, 'Knowledge map');
}

/** Fire-and-forget map generation after upload — never blocks upload response. */
export function generateMapAfterUpload(sessionId, { onComplete, onError, onStart } = {}) {
  if (!sessionId) return;
  setTimeout(() => {
    onStart?.();
    apiFetch(`/api/session/${sessionId}/generate-knowledge-map`, { method: 'POST', timeoutMs: 90000 })
      .then(async (r) => {
        if (!r.ok) throw new Error(`Map generation failed (${r.status})`);
        return r.json();
      })
      .then((data) => {
        if (data?.concepts?.length) onComplete?.(data);
        console.log('[knowledge_map] background generation done');
      })
      .catch((e) => {
        console.log('[knowledge_map] background generation failed', e);
        onError?.(e);
      });
  }, 100);
}

export async function getKnowledgeMap(sessionId) {
  if (!sessionId) {
    return { concepts: [], relationships: [], critical_gaps: [] };
  }
  return getCached(`knowledge-map:${sessionId}`, async () => {
    try {
      const res = await apiFetch(`/api/session/${sessionId}/knowledge-map`);
      if (!res.ok) return { concepts: [], relationships: [], critical_gaps: [] };
      return parseJsonResponse(res, 'Knowledge map');
    } catch {
      return { concepts: [], relationships: [], critical_gaps: [] };
    }
  }, { ttlMs: 300_000 });
}

export async function recordConceptMastery(sessionId, conceptName, correct) {
  const res = await apiFetch(`/api/session/${sessionId}/concept-mastery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      concept_name: conceptName,
      correct,
      status: correct ? 'mastered' : 'fading',
    }),
  });
  if (!res.ok) return null;
  return parseJsonResponse(res, 'Concept mastery');
}

export async function saveMessages(sessionId, messages, userId = null) {
  const toSave = messages
    .filter((m) => m.content && !m.socraticData && !m.socraticThinking)
    .map((m) => ({ id: m.id, role: m.role, content: m.content }));
  if (!toSave.length) return;
  try {
    const res = await apiFetch(`/api/session/${sessionId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: toSave, user_id: userId || undefined }),
    });
    if (!res.ok) console.warn('[saveMessages] failed', res.status);
  } catch (e) {
    console.warn('[saveMessages] error', e);
  }
}

export async function getUserSessions() {
  try {
    const res = await apiFetch('/api/user/sessions');
    if (!res.ok) return { sessions: [] };
    return res.json();
  } catch {
    return { sessions: [] };
  }
}

export function streamChat(sessionId, message, history, { onToken, onDone, onError, onSources, onCognitive }, enabledSources = [], mode = 'explication', v2Signals = {}) {
  let streamFinished = false;
  const finish = () => {
    if (streamFinished) return;
    streamFinished = true;
    onDone?.();
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS);

  const selectedSources = normalizeEnabledSources(enabledSources);
  const chatUrl = chatPathWithDataSources(`/api/chat/${sessionId}`, selectedSources);

  apiFetch(chatUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      history,
      enabled_sources: selectedSources,
      mode,
      response_time_ms: v2Signals.response_time_ms,
      error_count: v2Signals.error_count ?? 0,
      retry_count: v2Signals.retry_count ?? 0,
      mode_switches: v2Signals.mode_switches ?? 0,
      rage_clicks: v2Signals.rage_clicks ?? 0,
      copy_paste_detected: v2Signals.copy_paste_detected ?? false,
      quality_scores: v2Signals.quality_scores ?? [],
      session_duration_s: v2Signals.session_duration_s ?? 0,
      session_count: v2Signals.session_count ?? 1,
      current_concept: v2Signals.current_concept ?? '',
      mastered_concepts: v2Signals.mastered_concepts ?? [],
      abandoned: v2Signals.abandoned ?? false,
      student_id: v2Signals.student_id ?? null,
      language: v2Signals.language ?? 'fr',
    }),
    signal: controller.signal,
  })
    .then(async (res) => {
      clearTimeout(timeoutId);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(formatApiError(err, `Chat failed (${res.status})`, res.status));
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let sawDone = false;

      const pump = () =>
        reader.read().then(({ done, value }) => {
          if (done) {
            finish();
            return;
          }
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const data = line.slice(6).trim();
            if (data === '[DONE]') {
              sawDone = true;
              finish();
              continue;
            }
            try {
              const parsed = JSON.parse(data);
              if (parsed.cognitive) onCognitive?.(parsed);
              if (parsed.token) onToken(parsed.token);
              if (parsed.sources) onSources?.(parsed.sources);
              if (parsed.error) {
                streamFinished = true;
                onError?.(new Error(
                  typeof parsed.error === 'string' ? parsed.error : JSON.stringify(parsed.error),
                ));
              }
            } catch {
              /* ignore partial JSON */
            }
          }
          if (sawDone) {
            return reader.cancel().catch(() => {});
          }
          return pump();
        });

      return pump();
    })
    .catch((e) => {
      clearTimeout(timeoutId);
      if (e.name === 'AbortError') {
        onError?.(new Error('Request timed out. The server may still be processing — try again.'));
        return;
      }
      onError?.(e);
    });
}

export async function socraticChat(sessionId, message, history, questionNumber = 1, lang = 'fr') {
  const payloadLang = lang === 'en' ? 'en' : 'fr';
  const res = await apiFetch(`/api/socratic/${sessionId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history, question_number: questionNumber, lang: payloadLang }),
    timeoutMs: CHAT_CLIENT_TIMEOUT_MS,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Socratic API error ${res.status}`);
  }
  return res.json();
}

export async function gradeLibraryPracticeAttempt(sessionId, { attempt, exercise, turnId }) {
  const res = await apiFetch(`/api/library/practice/${sessionId}/grade`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      attempt,
      exercise,
      turn_id: turnId,
    }),
  });
  if (!res.ok) {
    let detail = `Practice grade error ${res.status}`;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  return res.json();
}

export async function completeVerifyQuiz(sessionId, payload) {
  const res = await apiFetch(`/api/library/verify/${sessionId}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let detail = `Verify complete error ${res.status}`;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  return res.json();
}

export async function completeRevisionDeck(sessionId, payload) {
  const res = await apiFetch(`/api/library/revision/${sessionId}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    let detail = `Revision complete error ${res.status}`;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  return res.json();
}

export async function practiceChat(sessionId, message, options = 'facile') {
  let difficulty = 'facile';
  let conceptId = null;
  let courseId = null;
  let documentIds = null;
  let lang = 'fr';
  let enabledSources = [];
  if (typeof options === 'string') {
    difficulty = options;
  } else if (options && typeof options === 'object') {
    ({
      difficulty = 'facile',
      conceptId = null,
      courseId = null,
      documentIds = null,
      lang = 'fr',
      enabledSources = [],
    } = options);
  }
  const selectedSources = normalizeEnabledSources(enabledSources);
  const body = {
    message,
    difficulty,
    lang: lang === 'en' ? 'en' : 'fr',
    enabled_sources: selectedSources,
  };
  if (conceptId) body.concept_id = conceptId;
  if (courseId) body.course_id = courseId;
  if (Array.isArray(documentIds) && documentIds.length) body.document_ids = documentIds;
  const practiceUrl = chatPathWithDataSources(`/api/practice/${sessionId}`, selectedSources);
  const res = await apiFetch(practiceUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    timeoutMs: CHAT_CLIENT_TIMEOUT_MS,
  });
  if (!res.ok) throw new Error(`Practice API error ${res.status}`);
  return res.json();
}

export async function verifyChat(sessionId, message, lang) {
  const resolvedLang = lang === 'en' ? 'en' : lang === 'fr' ? 'fr' : null;
  if (!resolvedLang) {
    if (import.meta.env.DEV) {
      console.warn('[verify/lang] api.js verifyChat: lang missing/invalid, defaulting to fr', lang);
    }
  }
  const payloadLang = resolvedLang || 'fr';
  if (import.meta.env.DEV) console.info('[verify/lang] api.js verifyChat body →', payloadLang);
  const res = await apiFetch(`/api/verify/${sessionId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, lang: payloadLang }),
    timeoutMs: CHAT_CLIENT_TIMEOUT_MS,
  });
  if (!res.ok) throw new Error(`Verify API error ${res.status}`);
  return res.json();
}

export async function revisionChat(sessionId, message, lang = 'fr') {
  const res = await apiFetch(`/api/revision/${sessionId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, lang: lang === 'en' ? 'en' : 'fr' }),
    timeoutMs: CHAT_CLIENT_TIMEOUT_MS,
  });
  if (!res.ok) throw new Error(`Revision API error ${res.status}`);
  return res.json();
}

const MODE_INTENT_TIMEOUT_MS = 3500;

const MODE_INTENT_NO_SIGNAL = Object.freeze({
  detected_mode: null,
  confidence: null,
  reason: 'classifier_unavailable',
});

/** Lightweight mode-intent classifier — fail-open, never blocks chat. */
export async function classifyModeIntent(
  message,
  currentMode = 'explication',
  history = [],
  { timeoutMs = MODE_INTENT_TIMEOUT_MS } = {},
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const hadToken = Boolean(getApiAuthToken());
  try {
    const res = await apiFetch('/api/library/classify-mode-intent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        current_mode: currentMode,
        history,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      // Fail-open, but never treat auth/HTTP failure as "no intent" without a log.
      if (res.status !== 408) {
        console.error('[classifyModeIntent] HTTP error (fail-open)', {
          status: res.status,
          hadToken,
        });
      }
      return {
        ...MODE_INTENT_NO_SIGNAL,
        reason: res.status === 401 ? 'classifier_unauthorized' : 'classifier_http_error',
        status: res.status,
      };
    }
    const data = await res.json().catch(() => null);
    if (!data || typeof data !== 'object') {
      return { ...MODE_INTENT_NO_SIGNAL, reason: 'classifier_malformed_json' };
    }
    return data;
  } catch (err) {
    const aborted = err?.name === 'AbortError';
    if (!aborted) {
      console.error('[classifyModeIntent] network error (fail-open)', {
        hadToken,
        message: err?.message,
      });
    }
    return {
      ...MODE_INTENT_NO_SIGNAL,
      reason: aborted ? 'classifier_timeout_or_network' : 'classifier_network_error',
    };
  } finally {
    clearTimeout(timer);
  }
}

export { MODE_INTENT_TIMEOUT_MS };

/** Fire-and-forget wake-up so the first real classify is less likely to cold-start timeout. */
export function warmModeIntentClassifier() {
  classifyModeIntent('', 'explication', [], { timeoutMs: 8000 }).catch(() => {});
}

/**
 * generateReport — calls /api/report/{sessionId} and triggers a browser download.
 * @param {string} sessionId
 * @param {object} reportData — { title, subtitle, student, course, professor, sections }
 */
export async function generateReport(sessionId, reportData) {
  const res = await apiFetch(`/api/report/${sessionId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(reportData),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(formatApiError(err, `Report generation failed (${res.status})`, res.status));
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Kapsul_${(reportData.title || 'report').slice(0, 40).replace(/\s+/g, '_')}.pdf`;
  document.body.appendChild(a);
  a.click();
  if (a.parentNode) a.parentNode.removeChild(a);
  URL.revokeObjectURL(url);
}

export const SESSION_STORAGE_KEY = 'kapsul_chat_session';
/** Survives hard reload (sessionStorage alone dies on some relaunches). */
export const LIBRARY_SESSION_KEY = 'kapsul_library_session';

export function persistLibrarySessionId(sessionId) {
  if (!sessionId) return;
  try {
    sessionStorage.setItem(LIBRARY_SESSION_KEY, sessionId);
    localStorage.setItem(LIBRARY_SESSION_KEY, sessionId);
  } catch { /* private mode */ }
}

export function readLibrarySessionId() {
  try {
    return sessionStorage.getItem(LIBRARY_SESSION_KEY)
      || localStorage.getItem(LIBRARY_SESSION_KEY)
      || null;
  } catch {
    return null;
  }
}

export function clearLibrarySessionId() {
  try {
    sessionStorage.removeItem(LIBRARY_SESSION_KEY);
    localStorage.removeItem(LIBRARY_SESSION_KEY);
  } catch { /* ignore */ }
}


// ── Admin Library API ─────────────────────────────────────────────────────

export async function adminUploadToLibrary(files, subject = '', description = '') {
  const form = new FormData();
  files.forEach(f => form.append('files', f));
  if (subject)     form.append('subject', subject);
  if (description) form.append('description', description);

  const res = await apiFetch('/api/admin/library/upload', {
    method: 'POST',
    body: form,
    headers: getAdminHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(formatApiError(err, `Upload failed (${res.status})`, res.status));
  }
  return res.json();
}

export async function adminGetLibrary() {
  const res = await apiFetch('/api/admin/library', { headers: getAdminHeaders() });
  if (!res.ok) throw new Error('Could not load library');
  return res.json();
}

export async function adminDeleteDocument(docId) {
  const res = await apiFetch(`/api/admin/library/${docId}`, {
    method: 'DELETE',
    headers: getAdminHeaders(),
  });
  if (!res.ok) throw new Error('Delete failed');
  return res.json();
}

// ── Student Library API ───────────────────────────────────────────────────

export async function getStudentLibrary() {
  return getCached('library:all', async () => {
    const res = await apiFetch('/api/library', { timeoutMs: LIBRARY_TIMEOUT_MS });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(formatApiError(err, `Could not load library (${res.status})`, res.status));
    }
    return res.json();
  });
}

/** Course content drill-down: ingested chunks (no embeddings). */
export async function getLibraryChunks(documentIds, { limit = 300 } = {}) {
  const ids = (documentIds || []).filter(Boolean);
  if (!ids.length) return { chunks: [], count: 0, document_ids: [] };
  const qs = new URLSearchParams({
    document_ids: ids.join(','),
    limit: String(limit),
  });
  const res = await apiFetch(`/api/library/chunks?${qs}`, { timeoutMs: LIBRARY_TIMEOUT_MS });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(formatApiError(err, `Could not load chunks (${res.status})`, res.status));
  }
  return res.json();
}

/** Load master_md for docs — does NOT create a student_sessions row. */
export async function prepareLibrarySession(documentIds) {
  const res = await apiFetch('/api/library/prepare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ document_ids: documentIds }),
    timeoutMs: CHAT_CLIENT_TIMEOUT_MS,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const errObj = new Error(formatApiError(err, `Prepare failed (${res.status})`, res.status));
    errObj.status = res.status;
    throw errObj;
  }
  return res.json();
}

/** Persist student_sessions row — call on first user message only. */
export async function startLibrarySession(documentIds) {
  const res = await apiFetch('/api/library/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ document_ids: documentIds }),
    timeoutMs: CHAT_CLIENT_TIMEOUT_MS,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const errObj = new Error(formatApiError(err, `Session start failed (${res.status})`, res.status));
    errObj.status = res.status;
    throw errObj;
  }
  return res.json();
}

/** Dev/test: count GET /api/library/session/* in this page load. */
let librarySessionFetchCount = 0;
export function resetLibrarySessionFetchCount() {
  librarySessionFetchCount = 0;
}
export function getLibrarySessionFetchCount() {
  return librarySessionFetchCount;
}

export async function getLibrarySession(sessionId) {
  librarySessionFetchCount += 1;
  const res = await apiFetch(`/api/library/session/${sessionId}`, {
    timeoutMs: CHAT_CLIENT_TIMEOUT_MS,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const errObj = new Error(formatApiError(err, 'Session not found', res.status));
    errObj.status = res.status;
    throw errObj;
  }
  return res.json();
}

export async function listLibrarySessions() {
  const cacheKey = `library-sessions:${authCacheScope()}`;
  return getCached(cacheKey, async () => withColdStartRetry(async () => {
    const hadToken = Boolean(getApiAuthToken());
    const res = await apiFetch('/api/library/sessions', { timeoutMs: 90000 });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const errObj = new Error(formatApiError(err, 'Could not load chats', res.status));
      errObj.status = res.status;
      errObj.unauthorized = res.status === 401 || res.status === 403;
      if (errObj.unauthorized) {
        logAuthFailure('listLibrarySessions', {
          status: res.status,
          url: '/api/library/sessions',
          hadToken,
        });
      }
      throw errObj;
    }
    return res.json();
  }), { ttlMs: 30_000 });
}

export async function renameLibrarySession(sessionId, displayName) {
  const res = await apiFetch(`/api/library/session/${sessionId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ display_name: displayName }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(formatApiError(err, 'Rename failed', res.status));
  }
  return res.json();
}

export async function archiveLibrarySession(sessionId) {
  const res = await apiFetch(`/api/library/session/${sessionId}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(formatApiError(err, 'Delete failed', res.status));
  }
  return res.json();
}

/** Sidebar ↔ StudentLibrary bridge for thread pick / new chat / list refresh. */
export const LIBRARY_SESSIONS_CHANGED = 'kapsul:library-sessions-changed';
export const LIBRARY_SESSION_SELECT = 'kapsul:library-session-select';
export const LIBRARY_SESSION_NEW = 'kapsul:library-session-new';

export function notifyLibrarySessionsChanged() {
  invalidateAuthCaches();
  window.dispatchEvent(new CustomEvent(LIBRARY_SESSIONS_CHANGED));
}

export function selectLibrarySession(sessionId) {
  window.dispatchEvent(new CustomEvent(LIBRARY_SESSION_SELECT, {
    detail: { sessionId },
  }));
}

export function requestNewLibraryChat() {
  window.dispatchEvent(new CustomEvent(LIBRARY_SESSION_NEW));
}

export function streamLibraryChat(sessionId, message, history,
                                   { onToken, onDone, onError, onSources, onExternalSources, onLearningEvent, onMiniCheck, onEmbeddedExercise },
                                   enabledSources = [], mode = 'explication', v2Signals = {}, lang = 'fr') {
  let streamFinished = false;
  let userAborted = false;
  let notifiedLearningThisStream = false;
  const finish = () => {
    if (streamFinished) return;
    streamFinished = true;
    onDone?.();
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CHAT_CLIENT_TIMEOUT_MS);

  const abort = () => {
    userAborted = true;
    clearTimeout(timeoutId);
    controller.abort();
  };

  const selectedSources = normalizeEnabledSources(enabledSources);
  const chatUrl = chatPathWithDataSources(`/api/library/chat/${sessionId}`, selectedSources);

  apiFetch(chatUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      history,
      enabled_sources: selectedSources,
      mode,
      lang: lang === 'en' ? 'en' : 'fr',
      ...(v2Signals.response_time_ms != null
        ? { response_time_ms: v2Signals.response_time_ms }
        : {}),
      ...(v2Signals.error_count > 0 ? { error_count: v2Signals.error_count } : {}),
      ...(v2Signals.retry_count > 0 ? { retry_count: v2Signals.retry_count } : {}),
      ...(v2Signals.session_duration_s != null
        ? { session_duration_s: v2Signals.session_duration_s }
        : {}),
    }),
    signal: controller.signal,
  })
    .then(async (res) => {
      clearTimeout(timeoutId);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(formatApiError(err, `Chat failed (${res.status})`, res.status));
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let sawDone = false;

      const pump = () =>
        reader.read().then(({ done, value }) => {
          if (done) {
            finish();
            return;
          }
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const data = line.slice(6).trim();
            if (data === '[DONE]') {
              sawDone = true;
              finish();
              continue;
            }
            try {
              const parsed = JSON.parse(data);
              if (parsed.token) onToken(parsed.token);
              if (parsed.sources) onSources?.(parsed.sources);
              if (parsed.external_sources_used) {
                onExternalSources?.(parsed.external_sources_used);
              }
              if (parsed.learning_event) {
                onLearningEvent?.(parsed.learning_event);
                if (!notifiedLearningThisStream) {
                  notifiedLearningThisStream = true;
                  notifyLearningUpdated('chat_sse_learning_event');
                }
              }
              if (parsed.turn) {
                onLearningEvent?.(parsed.turn);
              }
              if (parsed.turn_update) {
                onLearningEvent?.(parsed.turn_update);
              }
              if (parsed.mini_check?.questions?.length) {
                onMiniCheck?.(parsed.mini_check.questions);
              }
              if (parsed.embedded_exercise && !parsed.embedded_exercise.skip) {
                onEmbeddedExercise?.(parsed.embedded_exercise);
              }
              if (parsed.error) {
                streamFinished = true;
                onError?.(new Error(
                  typeof parsed.error === 'string' ? parsed.error : JSON.stringify(parsed.error),
                ));
              }
            } catch {
              /* ignore partial JSON */
            }
          }
          if (sawDone) {
            return reader.cancel().catch(() => {});
          }
          return pump();
        });

      return pump();
    })
    .catch((e) => {
      clearTimeout(timeoutId);
      if (e.name === 'AbortError') {
        if (userAborted) return;
        onError?.(new Error('Request timed out. The server may still be processing — try again.'));
        return;
      }
      onError?.(e);
    });

  return { abort, signal: controller.signal };
}

/**
 * getStorageStats — fetch storage statistics for a session from backend.
 * Used to populate the StorageStatus panel with real DB counts.
 */
export async function getStorageStats(sessionId) {
  try {
    const res = await apiFetch(`/api/session/${sessionId}/stats`);
    if (!res.ok) return null;
    return parseJsonResponse(res, 'Storage stats');
  } catch {
    return null;
  }
}

export async function fetchSuggestions(sessionId, lang = 'fr') {
  try {
    const res = await apiFetch(`/api/session/${sessionId}/suggestions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lang: lang === 'en' ? 'en' : 'fr' }),
    });
    if (!res.ok) return { suggestions: [] };
    return res.json();
  } catch {
    return { suggestions: [] };
  }
}

// Get or create document for a session
export async function getDocument(sessionId) {
  const res = await apiFetch(`/api/document/${sessionId}`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) return { id: null, title: '', blocks: [] };
  return res.json();
}

// Add a block (diagram, quiz, exercise, flashcard) to the document
export async function addDocumentBlock(sessionId, blockType, content) {
  const res = await apiFetch(`/api/document/${sessionId}/block`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({ block_type: blockType, content }),
  });
  if (!res.ok) {
    let detail = `addDocumentBlock failed ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = typeof body.detail === 'string' ? body.detail : detail;
    } catch { /* ignore */ }
    throw new Error(detail);
  }
  return res.json();
}

// Generate a Mermaid diagram from text
export async function generateDiagram(sessionId, text, suggestion, lang = 'fr') {
  const res = await apiFetch(`/api/diagram/${sessionId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({
      text,
      suggestion,
      lang: lang === 'en' ? 'en' : 'fr',
    }),
  });
  if (!res.ok) {
    let detail = `generateDiagram failed ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = typeof body.detail === 'string' ? body.detail : detail;
    } catch { /* ignore */ }
    throw new Error(detail);
  }
  return res.json();
}

// ── Professor analytics ───────────────────────────────────────────────────────

export async function getProfessorAnalyticsSummary(sessionId, timePeriod = 'this_week') {
  const res = await apiFetch(
    `/api/professor/analytics/${sessionId}/summary?time_period=${encodeURIComponent(timePeriod)}`,
    { headers: getAuthHeaders() },
  );
  if (!res.ok) return { total_questions: 0, top_topics: [], mode_breakdown: {} };
  return res.json();
}

export async function getProfessorBottlenecks(sessionId, timePeriod = 'this_week') {
  const res = await apiFetch(
    `/api/professor/analytics/${sessionId}/bottlenecks?time_period=${encodeURIComponent(timePeriod)}`,
    { headers: getAuthHeaders() },
  );
  if (!res.ok) return { bottlenecks: [] };
  return res.json();
}

export async function getProfessorEngagement(sessionId, timePeriod = 'this_week') {
  const res = await apiFetch(
    `/api/professor/analytics/${sessionId}/engagement?time_period=${encodeURIComponent(timePeriod)}`,
    { headers: getAuthHeaders() },
  );
  if (!res.ok) return { active_students: 0, total_students: 0, trend: [], top_students: [] };
  return res.json();
}

export async function getProfessorQuestionLog(sessionId, timePeriod = 'this_week', filters = {}) {
  const params = new URLSearchParams({ time_period: timePeriod });
  if (filters.search_text) params.set('search_text', filters.search_text);
  if (filters.topic_filter) params.set('topic_filter', filters.topic_filter);
  if (filters.difficulty_filter) params.set('difficulty_filter', filters.difficulty_filter);
  if (filters.mode_filter) params.set('mode_filter', filters.mode_filter);
  if (filters.limit != null) params.set('limit', String(filters.limit));
  if (filters.offset != null) params.set('offset', String(filters.offset));

  const res = await apiFetch(
    `/api/professor/analytics/${sessionId}/questions?${params}`,
    { headers: getAuthHeaders() },
  );
  if (!res.ok) return { questions: [], total: 0 };
  return res.json();
}

export async function fetchLearningState(userId, { courseId, subjectLabel, sessionId, lang } = {}) {
  const params = new URLSearchParams({ user_id: userId });
  if (courseId) params.set('course_id', courseId);
  if (subjectLabel) params.set('subject_label', subjectLabel);
  if (sessionId) params.set('session_id', sessionId);
  if (lang) params.set('lang', lang === 'en' ? 'en' : 'fr');
  const key = `learning-state:${params.toString()}`;
  const scope = courseId ? 'course' : 'global';
  try {
    const data = await getCached(key, async () => withColdStartRetry(async () => {
      const hadToken = Boolean(getApiAuthToken());
      const res = await apiFetch(
        `/api/v1/learning-state?${params}`,
        { headers: getAuthHeaders(), timeoutMs: LEARNING_EVENT_TIMEOUT_MS },
      );
      if (!res.ok) {
        let bodySnippet = '';
        try {
          bodySnippet = (await res.text()).slice(0, 500);
        } catch {
          bodySnippet = '';
        }
        const failMeta = {
          status: res.status,
          body: bodySnippet,
          hadToken,
          scope,
          userId,
          courseId: courseId || null,
          apiBase: resolveApiBase() || '(same-origin /api proxy)',
          pageOrigin: typeof window !== 'undefined' ? window.location.origin : '',
        };
        console.warn('[kapsul] fetchLearningState failed', failMeta);
        if (res.status === 401) {
          logAuthFailure('fetchLearningState', {
            status: res.status,
            url: `/api/v1/learning-state?${params}`,
            hadToken,
          });
        }
        if (typeof window !== 'undefined') {
          window.__kapsulLastLearningStateError = failMeta;
        }
        const errObj = new Error(`learning-state ${res.status}`);
        errObj.status = res.status;
        throw errObj;
      }
      const body = await res.json();
      if (body?.source === 'fetch_failed') {
        throw new Error('learning-state refused fetch_failed payload');
      }
      return body;
    }));
    return { ok: true, data };
  } catch (err) {
    return { ok: false, data: null, error: err?.message || 'fetch failed' };
  }
}

/**
 * Long-lived SSE: hints when learning_events rows are written.
 * Uses fetch (not EventSource) so Authorization headers work.
 * onConnected fires on each successful open — callers treat 2nd+ as reconnect → refetch.
 */
export async function subscribeLearningUpdates({
  onHint,
  onConnected,
  signal,
} = {}) {
  const res = await apiFetch('/api/v1/learning-updates/stream', {
    headers: getAuthHeaders({ Accept: 'text/event-stream' }),
    signal,
  });
  if (!res.ok) {
    throw new Error(`learning-updates stream ${res.status}`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const raw = line.slice(6).trim();
      if (!raw) continue;
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        continue;
      }
      if (parsed.type === 'connected') {
        onConnected?.(parsed);
      } else if (parsed.type === 'learning_event_written') {
        onHint?.(parsed);
      }
    }
  }
}

/** Day 5 orchestrator — read-only next-action (no mode switch). */
export async function fetchOrchestratorRecommendation(courseId, { sessionId, lang } = {}) {
  if (!courseId) return null;
  const params = new URLSearchParams({ course_id: courseId });
  if (sessionId) params.set('session_id', sessionId);
  if (lang) params.set('lang', lang === 'en' ? 'en' : 'fr');
  const key = `orchestrator:${params.toString()}`;
  return getCached(key, async () => {
    const res = await apiFetch(
      `/api/v1/orchestrator/next-action?${params}`,
      { headers: getAuthHeaders() },
    );
    if (!res.ok) return null;
    return res.json();
  });
}

/** Phase 3 weakness display — bands + evidence (no raw score). */
export async function fetchWeaknessDisplay(courseId, { lang } = {}) {
  if (!courseId) return null;
  const token = getApiAuthToken();
  if (!token) {
    throw new Error('weakness: not authenticated');
  }
  const params = new URLSearchParams({ course_id: courseId });
  if (lang) params.set('lang', lang);
  const key = `weakness:${params.toString()}`;
  return getCached(key, async () => {
    const res = await apiFetch(
      `/api/v1/weakness?${params}`,
      { headers: getAuthHeaders(), timeoutMs: LEARNING_EVENT_TIMEOUT_MS },
    );
    if (res.status === 401) {
      throw new Error('weakness: unauthorized');
    }
    if (!res.ok) {
      throw new Error(`weakness: HTTP ${res.status}`);
    }
    return res.json();
  });
}

/** Fiche signal emissions (Wave 1). */
export async function postFicheHelpRequested(body) {
  const res = await apiFetch('/api/v1/fiche-signals/help-requested', {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('help.requested failed');
  return res.json();
}

export async function postFicheConfidence(body) {
  const res = await apiFetch('/api/v1/fiche-signals/confidence', {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('confidence.submitted failed');
  return res.json();
}

export async function postFicheEffort(body) {
  const res = await apiFetch('/api/v1/fiche-signals/effort', {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('mental_effort.submitted failed');
  return res.json();
}

export async function postFicheReflection(body) {
  const res = await apiFetch('/api/v1/fiche-signals/reflection', {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('reflection.submitted failed');
  return res.json();
}

export async function completeLibrarySession(sessionId, body = {}) {
  const res = await apiFetch(`/api/library/${sessionId}/complete`, {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('session complete failed');
  return res.json();
}

export async function fetchPretestStatus(courseId) {
  const res = await apiFetch(`/api/v1/courses/${encodeURIComponent(courseId)}/pretest-status`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) return { show: false };
  return res.json();
}

export async function declinePretest(courseId) {
  const res = await apiFetch(`/api/v1/courses/${encodeURIComponent(courseId)}/pretest-decline`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error('pretest decline failed');
  return res.json();
}

export async function completePretest(courseId, body) {
  const res = await apiFetch(`/api/v1/courses/${encodeURIComponent(courseId)}/pretest-complete`, {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('pretest complete failed');
  return res.json();
}

/** P1 contract — POST /api/learning-events (dumb collector). */
export async function postLearningEvent(payload) {
  const res = await apiFetch('/api/learning-events', {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    timeoutMs: LEARNING_EVENT_TIMEOUT_MS,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Learning event failed');
  }
  return res.json();
}

/** P2 — ingest SKEMA course → shared knowledge graph */
export async function ingestCourseKnowledgeGraph(courseId, files = []) {
  const form = new FormData();
  for (const f of files) form.append('files', f);
  const res = await apiFetch(`/api/courses/${encodeURIComponent(courseId)}/ingest`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: files.length ? form : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Ingestion failed');
  }
  return res.json();
}

export async function fetchCourseKnowledgeGraph(courseId, { confirmedOnly = false } = {}) {
  const params = confirmedOnly ? '?confirmed_only=true' : '';
  try {
    const res = await apiFetch(
      `/api/courses/${encodeURIComponent(courseId)}/knowledge-graph${params}`,
      { timeoutMs: 45000 },
    );
    if (res.status === 401) {
      return { data: null, error: 'unauthorized' };
    }
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return { data: null, error: err.detail || `HTTP ${res.status}` };
    }
    const data = await res.json();
    return { data, error: null };
  } catch (err) {
    if (err?.isTimeout) return { data: null, error: 'timeout' };
    return { data: null, error: err?.message || 'fetch failed' };
  }
}

export async function fetchRelationMastery(sessionId = '') {
  const q = sessionId ? `?session_id=${encodeURIComponent(sessionId)}` : '';
  const res = await apiFetch(`/api/v1/relation-mastery${q}`, { headers: getAuthHeaders() });
  if (!res.ok) return [];
  const body = await res.json();
  return body.relations || [];
}

export async function validateKnowledgeGraphEdge(relationId, status) {
  const res = await apiFetch('/api/knowledge-graph/validate-edge', {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ relationId, status }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Validation failed');
  }
  return res.json();
}

/** Legacy v1 — event + mastery heuristic + scheduled review (full loop). */
export async function postLearningEventLegacy(payload) {
  const res = await apiFetch('/api/v1/learning-events', {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    timeoutMs: LEARNING_EVENT_TIMEOUT_MS,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Learning event failed');
  }
  return res.json();
}

export async function fetchScheduledReviews({ lang } = {}) {
  const params = new URLSearchParams();
  if (lang) params.set('lang', lang === 'en' ? 'en' : 'fr');
  const qs = params.toString();
  const res = await apiFetch(
    `/api/v1/scheduled-reviews${qs ? `?${qs}` : ''}`,
    { headers: getAuthHeaders() },
  );
  if (res.status === 401) {
    const err = new Error('scheduled_reviews: unauthorized');
    err.status = 401;
    throw err;
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(
      typeof body?.detail === 'string'
        ? body.detail
        : `scheduled_reviews failed (${res.status})`,
    );
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export async function createScheduledReview({
  conceptId,
  conceptName,
  scheduledFor,
  reviewType = 'recall',
  sessionId,
} = {}) {
  const res = await apiFetch('/api/v1/scheduled-reviews', {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      concept_id: conceptId || conceptName,
      concept_name: conceptName || conceptId,
      scheduled_for: scheduledFor,
      review_type: reviewType,
      session_id: sessionId || undefined,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Failed to create scheduled review');
  }
  return res.json();
}

export async function updateScheduledReview(reviewId, { scheduledFor, reviewType, conceptId, conceptName } = {}) {
  const res = await apiFetch(`/api/v1/scheduled-reviews/${reviewId}`, {
    method: 'PATCH',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      scheduled_for: scheduledFor,
      review_type: reviewType,
      concept_id: conceptId,
      concept_name: conceptName,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Failed to update scheduled review');
  }
  return res.json();
}

export async function deleteScheduledReview(reviewId) {
  const res = await apiFetch(`/api/v1/scheduled-reviews/${reviewId}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Failed to delete scheduled review');
  }
  return res.json();
}

/** Chat → calendar: detect schedule intent; optionally create the review. */
export async function detectScheduleIntent(message, {
  lang = 'fr', create = true, sessionId, courseId, currentMode, timeoutMs = CHAT_CLIENT_TIMEOUT_MS,
} = {}) {
  const hadToken = Boolean(getApiAuthToken());
  if (!hadToken) {
    console.error('[detectScheduleIntent] aborting — getApiAuthToken() empty (would 401)', {
      hadToken: false,
      status: 401,
    });
    const err = new Error('Schedule intent unauthorized — no auth token');
    err.status = 401;
    err.hadToken = false;
    throw err;
  }
  const res = await apiFetch('/api/v1/schedule-intent', {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      lang,
      create,
      session_id: sessionId || undefined,
      course_id: courseId || undefined,
      current_mode: currentMode || undefined,
    }),
    timeoutMs,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    console.error('[detectScheduleIntent] HTTP failure', {
      status: res.status,
      hadToken,
      detail: body?.detail || null,
    });
    const err = new Error(
      typeof body?.detail === 'string'
        ? body.detail
        : `Schedule intent failed (${res.status})`,
    );
    err.status = res.status;
    err.hadToken = hadToken;
    throw err;
  }
  return res.json();
}

/** Header search — courses/documents + concepts from existing library/mastery data. */
export async function searchStudentCatalog(query) {
  const q = (query || '').trim();
  if (!q) return { results: [], query: '' };
  const params = new URLSearchParams({ q });
  const res = await apiFetch(`/api/v1/student/search?${params}`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) return { results: [], query: q };
  return res.json();
}

export async function fetchStudentFlashcards() {
  const res = await apiFetch('/api/v1/student/flashcards', { headers: getAuthHeaders() });
  if (!res.ok) return { cards: [], total: 0 };
  return res.json();
}

export async function fetchStudentTodos() {
  const res = await apiFetch('/api/v1/student/todos', { headers: getAuthHeaders() });
  if (!res.ok) return { todos: [] };
  return res.json();
}

export async function fetchStudentCalendar() {
  const res = await apiFetch('/api/v1/student/calendar', { headers: getAuthHeaders() });
  if (!res.ok) return { events: [] };
  return res.json();
}

export async function toggleStudentTodo(todoId, done) {
  const res = await apiFetch(`/api/v1/student/todos/${todoId}`, {
    method: 'PATCH',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ done }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Todo update failed');
  }
  return res.json();
}

/** 4-stage learning path for one concept (no turn_id required). */
export async function fetchLearningPath(conceptId, { lang = 'fr' } = {}) {
  const params = new URLSearchParams();
  if (lang) params.set('lang', lang === 'en' ? 'en' : 'fr');
  const qs = params.toString();
  const res = await apiFetch(
    `/api/v1/concepts/${encodeURIComponent(conceptId)}/learning-path${qs ? `?${qs}` : ''}`,
    {
      headers: getAuthHeaders(),
      timeoutMs: 15000,
    },
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(formatApiError(err, `Learning path failed (${res.status})`, res.status));
  }
  return res.json();
}

/** Phase 1 guided actions — rule-engine recommendation after an assistant turn. */
export async function fetchNextActionRecommendation({ conceptId, turnId, lang = 'fr' }) {
  const res = await apiFetch('/api/chat/recommend-next-action', {
    method: 'POST',
    headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      concept_id: conceptId,
      turn_id: turnId,
      lang,
    }),
    timeoutMs: 15000,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(formatApiError(err, `Recommend failed (${res.status})`, res.status));
  }
  return res.json();
}

/** Fire-and-forget analytics when student clicks an action. */
export async function selectActionRecommendation(
  recId,
  resultingPromptText,
  modeSwitchDecision = null,
) {
  if (!recId) return null;
  try {
    const body = { resulting_prompt_text: resultingPromptText };
    if (modeSwitchDecision) body.mode_switch_decision = modeSwitchDecision;
    const res = await apiFetch(`/api/chat/action-recommendations/${recId}`, {
      method: 'PATCH',
      headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      timeoutMs: 8000,
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}
