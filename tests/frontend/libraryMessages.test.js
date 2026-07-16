import { describe, it, expect } from 'vitest';
import { normalizeLibraryMessages } from '../../src/kapsul/chat-mvp/libraryMessages.js';

describe('normalizeLibraryMessages', () => {
  it('keeps DB id, turn_id, concept_id for GuidedActionCard gate', () => {
    const out = normalizeLibraryMessages([
      {
        id: 'msg-u',
        role: 'user',
        content: 'Explique',
        turn_id: 't1',
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'msg-a',
        role: 'assistant',
        content: 'Voici…',
        turn_id: 't1',
        concept_id: 'concept-fx',
        created_at: '2026-01-01T00:00:01Z',
      },
    ]);
    expect(out).toHaveLength(2);
    expect(out[1].id).toBe('msg-a');
    expect(out[1].turn_id).toBe('t1');
    expect(out[1].concept_id).toBe('concept-fx');
    // Gate: m.turn_id && m.concept_id
    expect(Boolean(out[1].turn_id && out[1].concept_id)).toBe(true);
  });

  it('drops blank assistant placeholders (patchLastAssistant residue)', () => {
    const out = normalizeLibraryMessages([
      { id: '1', role: 'user', content: 'hi' },
      { id: '2', role: 'assistant', content: '' },
      { id: '3', role: 'assistant', content: '   ' },
      { id: '4', role: 'assistant', content: 'ok' },
    ]);
    expect(out.map((m) => m.id)).toEqual(['1', '4']);
  });

  it('uses stable fallback id when DB id missing', () => {
    const out = normalizeLibraryMessages([
      { role: 'user', content: 'a' },
      { role: 'assistant', content: 'b' },
    ]);
    expect(out[0].id).toBe('restored-0');
    expect(out[1].id).toBe('restored-1');
  });
});
