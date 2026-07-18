import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useLibraryChat } from '../../src/kapsul/chat-mvp/useLibraryChat.js';

const langState = { lang: 'fr' };

vi.mock('../../src/kapsul/i18n/useAppLanguage.js', () => ({
  useAppLanguage: () => ({
    lang: langState.lang,
    fr: langState.lang !== 'en',
    setLang: vi.fn(),
  }),
}));

vi.mock('../../src/kapsul/chat-mvp/api.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    streamLibraryChat: vi.fn(() => ({ abort: vi.fn() })),
    socraticChat: vi.fn(),
    practiceChat: vi.fn(),
    verifyChat: vi.fn(),
    revisionChat: vi.fn(),
  };
});

import {
  streamLibraryChat, socraticChat, practiceChat, verifyChat, revisionChat,
} from '../../src/kapsul/chat-mvp/api.js';

describe('useLibraryChat lang propagation', () => {
  beforeEach(() => {
    langState.lang = 'fr';
    streamLibraryChat.mockReset();
    streamLibraryChat.mockImplementation((_sid, _text, _history, handlers) => {
      queueMicrotask(() => {
        handlers.onToken?.('ok');
        handlers.onDone?.();
      });
      return { abort: vi.fn() };
    });
    socraticChat.mockReset();
    practiceChat.mockReset();
    verifyChat.mockReset();
    revisionChat.mockReset();
    socraticChat.mockResolvedValue({ question: 'Q?', questionNumber: 1 });
    practiceChat.mockResolvedValue({ context: 'C', questions: [], correction: '' });
    verifyChat.mockResolvedValue({ questions: [] });
    revisionChat.mockResolvedValue({ cards: [] });
  });

  it('passes lang in streamLibraryChat body via 8th argument', async () => {
    const { result } = renderHook(() => useLibraryChat('sess-1', true, { hydrate: false }));

    await act(async () => {
      await result.current.sendMessage('explain MNCs', 'explication', [], {
        sessionId: 'sess-1',
        skipUserBubble: true,
      });
    });

    expect(streamLibraryChat).toHaveBeenCalledWith(
      'sess-1',
      'explain MNCs',
      expect.any(Array),
      expect.any(Object),
      expect.any(Array),
      'explication',
      expect.any(Object),
      'fr',
    );
  });

  it('uses fresh lang after mid-session toggle', async () => {
    const { result, rerender } = renderHook(() => useLibraryChat('sess-1', true, { hydrate: false }));

    await act(async () => {
      await result.current.sendMessage('first', 'explication', [], {
        sessionId: 'sess-1',
        skipUserBubble: true,
      });
    });
    expect(streamLibraryChat.mock.calls.at(-1)[7]).toBe('fr');

    langState.lang = 'en';
    rerender();

    await act(async () => {
      await result.current.sendMessage('second', 'explication', [], {
        sessionId: 'sess-1',
        skipUserBubble: true,
      });
    });
    expect(streamLibraryChat.mock.calls.at(-1)[7]).toBe('en');
  });

  it('passes lang to structured mode APIs', async () => {
    langState.lang = 'en';
    const { result, rerender } = renderHook(() => useLibraryChat('sess-1', true, { hydrate: false }));
    rerender();

    await act(async () => {
      await result.current.sendMessage('guide me', 'socratique', [], { sessionId: 'sess-1' });
    });
    await waitFor(() => expect(socraticChat).toHaveBeenCalled());
    expect(socraticChat.mock.calls.at(-1)[4]).toBe('en');

    await act(async () => {
      await result.current.sendMessage('practice', 'entrainement', [], {
        sessionId: 'sess-1',
        skipUserBubble: true,
      });
    });
    expect(practiceChat.mock.calls.at(-1)[2].lang).toBe('en');

    await act(async () => {
      await result.current.sendMessage('quiz', 'verification', [], {
        sessionId: 'sess-1',
        skipUserBubble: true,
      });
    });
    expect(verifyChat.mock.calls.at(-1)[2]).toBe('en');

    await act(async () => {
      await result.current.sendMessage('flashcards', 'revision', [], {
        sessionId: 'sess-1',
        skipUserBubble: true,
      });
    });
    expect(revisionChat.mock.calls.at(-1)[2]).toBe('en');
  });
});
