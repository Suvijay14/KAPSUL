/**
 * Normalize persisted library chat messages for the UI.
 * Filters blank assistant placeholders; keeps stable DB ids + guided-card fields.
 */

export function normalizeLibraryMessages(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((m, i) => {
      const role = m?.role === 'user' ? 'user' : 'assistant';
      const content = typeof m?.content === 'string' ? m.content : '';
      if (role === 'assistant' && !content.trim()) return null;
      const id = m?.id || `restored-${i}`;
      const out = { id, role, content };
      if (m?.turn_id) out.turn_id = m.turn_id;
      if (m?.concept_id) out.concept_id = m.concept_id;
      if (m?.concept_name) out.concept_name = m.concept_name;
      if (m?.created_at) out.created_at = m.created_at;
      return out;
    })
    .filter(Boolean);
}
