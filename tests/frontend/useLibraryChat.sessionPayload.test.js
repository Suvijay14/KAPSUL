import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useLibraryChat } from '../../src/kapsul/chat-mvp/useLibraryChat.js';
import {
  stashLibrarySessionPayload,
  clearLibrarySessionPayload,
} from '../../src/kapsul/chat-mvp/sessionPayloadBridge.js';

vi.mock('../../src/kapsul/chat-mvp/api.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getLibrarySession: vi.fn(),
    streamLibraryChat: vi.fn(() => ({ abort: vi.fn() })),
  };
});

import { getLibrarySession, getLibrarySessionFetchCount, resetLibrarySessionFetchCount } from '../../src/kapsul/chat-mvp/api.js';

describe('useLibraryChat session payload bridge', () => {
  beforeEach(() => {
    clearLibrarySessionPayload();
    resetLibrarySessionFetchCount();
    getLibrarySession.mockReset();
  });

  it('consumes stashed payload instead of refetching getLibrarySession', async () => {
    stashLibrarySessionPayload({
      sessionId: 'sess-a',
      data: {
        messages: [
          { id: 'm1', role: 'user', content: 'Bonjour' },
          { id: 'm2', role: 'assistant', content: 'Salut' },
        ],
      },
    });

    const { result, rerender } = renderHook(
      ({ sid, hydrate }) => useLibraryChat(sid, true, { hydrate }),
      { initialProps: { sid: null, hydrate: false } },
    );

    await act(async () => {
      rerender({ sid: 'sess-a', hydrate: true });
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);
    });
    expect(getLibrarySession).not.toHaveBeenCalled();
    expect(getLibrarySessionFetchCount()).toBe(0);
  });

  it('preserves optimistic messages when sessionId is minted with hydrate=false', async () => {
    const { result, rerender } = renderHook(
      ({ sid, hydrate }) => useLibraryChat(sid, true, { hydrate }),
      { initialProps: { sid: null, hydrate: false } },
    );

    await act(async () => {
      result.current.setMessages([
        { id: 'u1', role: 'user', content: 'Hello' },
        { id: 't1', role: 'assistant', socraticThinking: true, thinkingLabel: 'Thinking…' },
      ]);
    });

    await act(async () => {
      rerender({ sid: 'sess-new', hydrate: false });
    });

    expect(result.current.messages).toHaveLength(2);
    expect(result.current.messages[0].content).toBe('Hello');
    expect(getLibrarySession).not.toHaveBeenCalled();
  });
});
