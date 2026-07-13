/** In-memory dedup + short TTL cache for identical GET fetches across hooks/routes. */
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
