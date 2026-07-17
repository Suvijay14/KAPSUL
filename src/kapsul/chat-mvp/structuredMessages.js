/** Keys for structured assistant payloads (one per message). */
export const STRUCTURED_DATA_KEYS = Object.freeze([
  'socraticData',
  'practiceData',
  'verifyData',
  'revisionData',
]);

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

/** Build a clean assistant message carrying exactly one structured payload. */
export function createStructuredAssistantMessage(dataKey, data, { id, thinkingLabel } = {}) {
  const msg = {
    id: id || (typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `m-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`),
    role: 'assistant',
    content: '',
    [dataKey]: data,
  };
  if (thinkingLabel) msg.thinkingLabel = thinkingLabel;
  return msg;
}

/** Which template to render — first match wins; callers should ensure a single payload. */
export function resolveStructuredTemplate(message) {
  if (!message || message.role !== 'assistant') return null;
  if (message[STRUCTURED_THINKING_KEY]) return 'thinking';
  if (message.socraticData) return 'socratic';
  if (message.practiceData) return 'practice';
  if (message.verifyData) return 'verify';
  if (message.revisionData) return 'revision';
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
