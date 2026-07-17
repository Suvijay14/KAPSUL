import { describe, it, expect } from 'vitest';
import {
  hasStructuredPayload,
  patchLastPlainAssistant,
  resolveStructuredTemplate,
  stripStructuredPayload,
} from '../../src/kapsul/chat-mvp/structuredMessages.js';

describe('structuredMessages', () => {
  it('resolveStructuredTemplate prefers a single payload', () => {
    expect(resolveStructuredTemplate({ role: 'assistant', socraticData: { question: 'Q' } })).toBe('socratic');
    expect(resolveStructuredTemplate({ role: 'assistant', practiceData: { context: 'C' } })).toBe('practice');
  });

  it('patchLastPlainAssistant skips structured assistant rows', () => {
    const messages = [
      { id: 'u1', role: 'user', content: 'hi' },
      { id: 'a1', role: 'assistant', socraticData: { question: 'Q?' }, content: '' },
    ];
    const next = patchLastPlainAssistant(messages, { content: 'streamed text' });
    expect(next).toHaveLength(3);
    expect(next[1].socraticData).toEqual({ question: 'Q?' });
    expect(next[1].content).toBe('');
    expect(next[2].content).toBe('streamed text');
    expect(hasStructuredPayload(next[2])).toBe(false);
  });

  it('stripStructuredPayload removes all template keys', () => {
    const stripped = stripStructuredPayload({
      id: 'a1',
      role: 'assistant',
      socraticData: { question: 'Q' },
      socraticThinking: true,
      practiceData: { x: 1 },
      content: 'x',
    });
    expect(stripped.socraticData).toBeUndefined();
    expect(stripped.practiceData).toBeUndefined();
    expect(stripped.socraticThinking).toBeUndefined();
    expect(stripped.content).toBe('x');
  });
});
