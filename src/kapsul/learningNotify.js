/** Shared learning-state refresh signal — no React, safe to import from api.js. */
import { invalidateCache } from './requestCache.js';

export function notifyLearningUpdated() {
  invalidateCache('learning-state:');
  invalidateCache('weakness:');
  invalidateCache('orchestrator:');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('kapsul:learning-updated'));
  }
}
