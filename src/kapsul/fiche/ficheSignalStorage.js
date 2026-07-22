const SKIP_PREFIX = 'kapsul_fiche_skip_';

export function isSignalSkipped(sessionId, signalKey) {
  if (!sessionId || !signalKey) return false;
  try {
    return localStorage.getItem(`${SKIP_PREFIX}${signalKey}:${sessionId}`) === '1';
  } catch {
    return false;
  }
}

export function skipSignalForSession(sessionId, signalKey) {
  if (!sessionId || !signalKey) return;
  try {
    localStorage.setItem(`${SKIP_PREFIX}${signalKey}:${sessionId}`, '1');
  } catch {
    /* ignore */
  }
}
