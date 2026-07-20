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

/** True for connection failures and 5xx — not auth or client errors. */
export function isColdStartRetryable(err, status) {
  if (status === 401 || status === 403 || status === 400) return false;
  if (typeof status === 'number' && status >= 500) return true;
  if (isReconnectError(err)) return true;
  if (!status && err) return true;
  return false;
}

/** Single retry after 3s for bootstrap calls during Render cold start. */
export async function withColdStartRetry(fn, { delayMs = 3000 } = {}) {
  try {
    return await fn();
  } catch (err) {
    const status = err?.status;
    if (!isColdStartRetryable(err, status)) throw err;
    await new Promise((resolve) => { setTimeout(resolve, delayMs); });
    return fn();
  }
}
