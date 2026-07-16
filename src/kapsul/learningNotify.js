/** Shared learning-state refresh signal — debounced, safe to import from api.js. */
import { invalidateCache } from './requestCache.js';

const DEBOUNCE_MS = 280;
let debounceTimer = null;
let pendingReason = null;

/**
 * Schedule one invalidation + one kapsul:learning-updated burst after debounce.
 * Multiple calls within the window collapse to a single refetch round.
 */
export function notifyLearningUpdated(reason = 'unknown') {
  pendingReason = reason;
  if (debounceTimer != null) return;
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    const why = pendingReason;
    pendingReason = null;
    invalidateCache('learning-state:');
    invalidateCache('weakness:');
    invalidateCache('orchestrator:');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kapsul:learning-updated', {
        detail: { reason: why },
      }));
    }
  }, DEBOUNCE_MS);
}

/** Test-only: flush pending debounced notify immediately. */
export function flushLearningUpdatedForTests() {
  if (debounceTimer == null) return;
  clearTimeout(debounceTimer);
  debounceTimer = null;
  const why = pendingReason;
  pendingReason = null;
  invalidateCache('learning-state:');
  invalidateCache('weakness:');
  invalidateCache('orchestrator:');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('kapsul:learning-updated', {
      detail: { reason: why || 'test_flush' },
    }));
  }
}

/** Cancel a pending debounced notify (e.g. unmount). */
export function cancelPendingLearningUpdated() {
  if (debounceTimer != null) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  pendingReason = null;
}
