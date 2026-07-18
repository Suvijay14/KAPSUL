import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useLibraryChat } from '../../src/kapsul/chat-mvp/useLibraryChat.js';

vi.mock('../../src/kapsul/chat-mvp/api.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    streamLibraryChat: vi.fn(() => ({ abort: vi.fn() })),
  };
});

import { streamLibraryChat } from '../../src/kapsul/chat-mvp/api.js';

describe('useLibraryChat generationModeId stamping', () => {
  beforeEach(() => {
    streamLibraryChat.mockReset();
    streamLibraryChat.mockImplementation((_sid, _text, _history, handlers) => {
      queueMicrotask(() => {
        handlers.onToken?.('Réponse');
        handlers.onDone?.();
      });
      return { abort: vi.fn() };
    });
  });

  it('stamps generationModeId on streamed assistant messages at creation', async () => {
    const { result } = renderHook(() => useLibraryChat('sess-1', true, { hydrate: false }));

    await act(async () => {
      await result.current.sendMessage('Pourquoi X ?', 'explication', [], {
        sessionId: 'sess-1',
        skipUserBubble: true,
        generationModeId: 'check',
      });
    });

    await waitFor(() => {
      expect(result.current.messages.some((m) => m.generationModeId === 'check')).toBe(true);
    });

    const assistant = result.current.messages.find((m) => m.role === 'assistant' && m.generationModeId);
    expect(assistant.generationModeId).toBe('check');
    expect(streamLibraryChat).toHaveBeenCalledWith(
      'sess-1',
      'Pourquoi X ?',
      expect.any(Array),
      expect.any(Object),
      expect.any(Array),
      'explication',
      expect.any(Object),
      'fr',
    );
  });
});
