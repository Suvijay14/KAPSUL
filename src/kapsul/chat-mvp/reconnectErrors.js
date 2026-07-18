/** Distinguish genuine auth failures from cold-start timeouts / server errors. */

export function isSessionAuthError(err) {
  return err?.status === 401 || err?.status === 403;
}

export function isReconnectError(err) {
  return Boolean(err?.isTimeout)
    || (typeof err?.status === 'number' && err.status >= 500);
}

export function reconnectBannerMessage(fr) {
  return fr
    ? 'Kapsul se reconnecte — cela peut prendre un instant'
    : 'Kapsul is reconnecting — this may take a moment';
}

export function formatSessionLoadError(err, fr, { auth, fallback }) {
  if (isSessionAuthError(err)) return auth;
  if (isReconnectError(err)) return reconnectBannerMessage(fr);
  return err?.message || fallback;
}

/** Retry transient cold-start failures with exponential backoff (5s base, max 3 attempts). */
export async function withReconnectRetry(fn, { maxAttempts = 3, baseDelayMs = 5000, onReconnecting } = {}) {
  let lastErr;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isReconnectError(err) || attempt >= maxAttempts - 1) throw err;
      onReconnecting?.(attempt + 1);
      const delay = baseDelayMs * (2 ** attempt);
      await new Promise((resolve) => { setTimeout(resolve, delay); });
    }
  }
  throw lastErr;
}
