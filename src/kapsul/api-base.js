/** Normalize API base — bare hostnames break Safari fetch ("did not match the expected pattern"). */
export function normalizeApiBase(raw) {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed.replace(/\/$/, '');
  return `https://${trimmed.replace(/\/$/, '')}`;
}

/** Prefer same-origin /api proxy on Vercel (vercel.json rewrites → Render). */
export function resolveApiBase() {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (/\.vercel\.app$/i.test(host)) return '';
  }
  return normalizeApiBase(import.meta.env.VITE_API_BASE);
}

export function buildApiUrl(path) {
  const base = resolveApiBase();
  const p = path.startsWith('/') ? path : `/${path}`;
  return base ? `${base}${p}` : p;
}

const AUTH_TIMEOUT_MS = 90000;

export async function fetchJson(path, options = {}, timeoutMs = AUTH_TIMEOUT_MS) {
  const url = buildApiUrl(path);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    let data = {};
    try {
      data = await res.json();
    } catch {
      /* empty or non-JSON body */
    }
    return { res, data };
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(
        'Le serveur met trop de temps à répondre (démarrage en cours). Réessayez dans quelques secondes.'
      );
    }
    throw new Error('Impossible de joindre le serveur. Vérifiez votre connexion internet.');
  } finally {
    clearTimeout(timer);
  }
}

/** Wake cold Render instance before the user submits credentials. */
export function pingApi() {
  fetch(buildApiUrl('/api/v1/auth/login'), { method: 'GET' }).catch(() => {});
}
