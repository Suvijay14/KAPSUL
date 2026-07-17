import { describe, it, expect } from 'vitest';
import {
  createStructuredAssistantMessage,
  normalizeModeRoute,
  resolveStructuredTemplate,
  toLibraryStreamMode,
} from '../../src/kapsul/chat-mvp/structuredMessages.js';

describe('structuredMessages mode routing', () => {
  it('normalizes UI ids and API keys to the same route bucket', () => {
    expect(normalizeModeRoute('practice')).toBe('practice');
    expect(normalizeModeRoute('entrainement')).toBe('practice');
    expect(normalizeModeRoute('socratic')).toBe('socratic');
    expect(normalizeModeRoute('socratique')).toBe('socratic');
    expect(normalizeModeRoute('check')).toBe('verify');
    expect(normalizeModeRoute('verification')).toBe('verify');
  });

  it('maps routes to library stream API mode keys', () => {
    expect(toLibraryStreamMode('practice')).toBe('entrainement');
    expect(toLibraryStreamMode('entrainement')).toBe('entrainement');
    expect(toLibraryStreamMode('explain')).toBe('explication');
  });

  it('creates messages with exactly one structured payload', () => {
    const msg = createStructuredAssistantMessage('practiceData', { context: 'x' });
    expect(msg.practiceData).toEqual({ context: 'x' });
    expect(msg.socraticData).toBeUndefined();
    expect(msg.structuredTemplate).toBe('practice');
    expect(resolveStructuredTemplate(msg)).toBe('practice');
  });

  it('refuses ambiguous dual-payload messages', () => {
    const msg = {
      role: 'assistant',
      socraticData: { question: 'q' },
      practiceData: { context: 'c' },
    };
    expect(resolveStructuredTemplate(msg)).toBeNull();
  });
});
