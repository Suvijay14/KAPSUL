/**
 * Global backend cold-start / wake-up signal.
 * Set when /api/health is slow or fails; cleared on the next successful API response.
 */

export const BACKEND_WARMING_CLEARED = 'kapsul:backend-warming-cleared';

let warming = false;
const listeners = new Set();

function emitChange() {
  for (const fn of listeners) fn(warming);
}

export function isBackendWarming() {
  return warming;
}

export function setBackendWarming(next) {
  const value = Boolean(next);
  if (warming === value) return;
  warming = value;
  emitChange();
  if (!value && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(BACKEND_WARMING_CLEARED));
  }
}

export function subscribeBackendWarming(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Call after any successful API response — clears warming once backend is responsive. */
export function noteApiSuccess() {
  if (warming) setBackendWarming(false);
}

export function backendWarmingMessage(fr) {
  return fr
    ? 'Kapsul se réveille…'
    : 'Kapsul is waking up…';
}

/**
 * Probe Render health on app boot.
 * Slow (> slowMs) or failed responses mark the backend as warming.
 */
export async function probeBackendHealth({
  timeoutMs = 5000,
  slowMs = 3000,
} = {}) {
  const url = typeof window !== 'undefined'
    ? '/api/health'
    : 'https://kapsul.onrender.com/api/health';
  const t0 = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    const elapsed = performance.now() - t0;
    if (!res.ok || elapsed > slowMs) {
      setBackendWarming(true);
      return { ok: false, elapsedMs: elapsed, status: res.status };
    }
    noteApiSuccess();
    return { ok: true, elapsedMs: elapsed, status: res.status };
  } catch {
    setBackendWarming(true);
    return { ok: false, elapsedMs: performance.now() - t0, status: null };
  } finally {
    clearTimeout(timer);
  }
}
