const PENDING_KEY = 'kapsul_pending_onboarding';

export function markOnboardingPending() {
  try { localStorage.setItem(PENDING_KEY, '1'); } catch { /* ignore */ }
}

export function clearOnboardingPending() {
  try { localStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
}

export function isOnboardingPending() {
  try { return localStorage.getItem(PENDING_KEY) === '1'; } catch { return false; }
}

export function syncOnboardingPending(completed) {
  if (completed) clearOnboardingPending();
  else markOnboardingPending();
}
