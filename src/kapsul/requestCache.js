/**
 * In-memory dedup + short TTL cache for identical GET fetches across hooks/routes.
 *
 * INVALIDATION IS MANDATORY after any write that changes the cached resource.
 * This 120s TTL has already caused two user-visible honesty bugs:
 *   3.2 — relaunch looked wiped when a failed/empty response was cached as progress
 *   3.3 — Hub/sidebar stayed stale after learning_events because chat SSE
 *         dispatched without invalidateCache
 * Never cache a fetch_failed / error payload as successful empty data
 * (see learningStateFetchPolicy.isCacheableLearningPayload). Callers that
 * mutate learning state MUST call invalidateCache('learning-state:') via
 * notifyLearningUpdated() — a bare CustomEvent is not enough.
 */
const cache = new Map();
const inflight = new Map();

export function getCached(key, fetcher, { ttlMs = 120_000 } = {}) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.ts < ttlMs) return Promise.resolve(hit.data);

  const pending = inflight.get(key);
  if (pending) return pending;

  const promise = Promise.resolve()
    .then(fetcher)
    .then((data) => {
      cache.set(key, { data, ts: Date.now() });
      inflight.delete(key);
      return data;
    })
    .catch((err) => {
      // Errors must not enter the cache — a failed fetch is not "no_data_yet".
      inflight.delete(key);
      throw err;
    });
  inflight.set(key, promise);
  return promise;
}

export function invalidateCache(keyOrPrefix) {
  for (const key of [...cache.keys(), ...inflight.keys()]) {
    if (key === keyOrPrefix || key.startsWith(keyOrPrefix)) {
      cache.delete(key);
      inflight.delete(key);
    }
  }
}
