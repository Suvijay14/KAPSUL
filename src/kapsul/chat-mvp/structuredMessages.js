/** Keys for structured assistant payloads (one per message). */
export const STRUCTURED_DATA_KEYS = Object.freeze([
  'socraticData',
  'practiceData',
  'verifyData',
  'revisionData',
]);

const MODE_ROUTE = Object.freeze({
  explain: 'explain',
  explication: 'explain',
  socratic: 'socratic',
  socratique: 'socratic',
  practice: 'practice',
  entrainement: 'practice',
  check: 'verify',
  verification: 'verify',
  recall: 'revision',
  revision: 'revision',
});

/** UI tab id or backend API mode key → routing bucket for sendMessage. */
export function normalizeModeRoute(mode) {
  return MODE_ROUTE[mode] || 'explain';
}

/** Part D — known gap: overflow UI modes (teach_back, metacog, …) fall through to explication stream. */

/** Backend mode string for streamLibraryChat /api/library/chat. */
export function toLibraryStreamMode(mode) {
  const route = normalizeModeRoute(mode);
  if (route === 'explain') return 'explication';
  if (route === 'socratic') return 'socratique';
  if (route === 'practice') return 'entrainement';
  if (route === 'verify') return 'verification';
  if (route === 'revision') return 'revision';
  return 'explication';
}

export const STRUCTURED_THINKING_KEY = 'socraticThinking';

export function hasStructuredPayload(message) {
  if (!message || message.role !== 'assistant') return false;
  if (message[STRUCTURED_THINKING_KEY]) return true;
  return STRUCTURED_DATA_KEYS.some((key) => message[key] != null);
}

/** Strip all structured template fields — plain assistant bubble only. */
export function stripStructuredPayload(message) {
  if (!message) return message;
  const next = { ...message };
  delete next[STRUCTURED_THINKING_KEY];
  delete next.thinkingLabel;
  for (const key of STRUCTURED_DATA_KEYS) delete next[key];
  return next;
}

const DATA_KEY_TO_TEMPLATE = Object.freeze({
  socraticData: 'socratic',
  practiceData: 'practice',
  verifyData: 'verify',
  revisionData: 'revision',
});

/** Build a clean assistant message carrying exactly one structured payload.
 *  Note: gradeCompleted / turn_id / concept_id are patched client-side after
 *  grade/completion; structured rows are not persisted server-side (content: ''). */
export function createStructuredAssistantMessage(dataKey, data, { id, thinkingLabel } = {}) {
  const msg = {
    id: id || (typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `m-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`),
    role: 'assistant',
    content: '',
    structuredTemplate: DATA_KEY_TO_TEMPLATE[dataKey] || null,
    [dataKey]: data,
  };
  if (thinkingLabel) msg.thinkingLabel = thinkingLabel;
  for (const key of STRUCTURED_DATA_KEYS) {
    if (key !== dataKey) delete msg[key];
  }
  delete msg.structuredSuperseded;
  delete msg.socraticThinking;
  return msg;
}

/** Which template to render — explicit tag first, then sole payload key. */
export function resolveStructuredTemplate(message) {
  if (!message || message.role !== 'assistant') return null;
  if (message[STRUCTURED_THINKING_KEY]) return 'thinking';
  if (message.structuredTemplate) return message.structuredTemplate;
  const matches = STRUCTURED_DATA_KEYS.filter((key) => message[key] != null);
  if (matches.length !== 1) return null;
  if (matches[0] === 'socraticData') return 'socratic';
  if (matches[0] === 'practiceData') return 'practice';
  if (matches[0] === 'verifyData') return 'verify';
  if (matches[0] === 'revisionData') return 'revision';
  return null;
}

export function lastAssistantIndex(messages, { plainOnly = false } = {}) {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i]?.role !== 'assistant') continue;
    if (plainOnly && hasStructuredPayload(messages[i])) continue;
    return i;
  }
  return -1;
}

export function patchLastPlainAssistant(messages, patch) {
  const idx = lastAssistantIndex(messages, { plainOnly: true });
  if (idx < 0) {
    return [...messages, {
      id: typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `m-${Date.now()}`,
      role: 'assistant',
      content: '',
      ...patch,
    }];
  }
  const copy = [...messages];
  copy[idx] = stripStructuredPayload({ ...copy[idx], ...patch });
  return copy;
}
