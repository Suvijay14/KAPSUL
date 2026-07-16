/**
 * One-shot session payload from openExistingSession → useLibraryChat (no duplicate GET).
 * Module singleton avoids React state races on thread switch.
 */
let pending = null;

/** @param {{ sessionId: string, data: object }} payload */
export function stashLibrarySessionPayload(payload) {
  pending = payload;
}

/** @param {string} sessionId */
export function consumeLibrarySessionPayload(sessionId) {
  if (!pending || pending.sessionId !== sessionId) return null;
  const data = pending.data;
  pending = null;
  return data;
}

export function clearLibrarySessionPayload() {
  pending = null;
}
