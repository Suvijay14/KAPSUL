import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useLibraryChat } from '../../src/kapsul/chat-mvp/useLibraryChat.js';

vi.mock('../../src/kapsul/chat-mvp/api.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    socraticChat: vi.fn(() => new Promise(() => {})),
    practiceChat: vi.fn(),
    streamLibraryChat: vi.fn(() => ({ abort: vi.fn() })),
  };
});

import { socraticChat, practiceChat } from '../../src/kapsul/chat-mvp/api.js';

describe('useLibraryChat structured mode routing', () => {
  beforeEach(() => {
    socraticChat.mockReset();
    practiceChat.mockReset();
    practiceChat.mockResolvedValue({
      context: 'Parité des taux',
      questions: [{ id: 1, text: 'Calculez…' }],
      correction: '…',
      difficulty: 'facile',
    });
  });

  it('cancelStructured invalidates in-flight socratic before practice applies', async () => {
    socraticChat.mockImplementation(() => new Promise(() => {}));

    const { result } = renderHook(() => useLibraryChat('sess-1', true, { hydrate: false }));

    await act(async () => {
      result.current.sendMessage('guide moi', 'socratique', [], { sessionId: 'sess-1' });
    });

    await waitFor(() => {
      expect(result.current.messages.some((m) => m.socraticThinking)).toBe(true);
    });

    await act(async () => {
      result.current.cancelStructured();
      await result.current.sendMessage(
        'entraine moi sur la parité',
        'entrainement',
        [],
        { sessionId: 'sess-1', skipUserBubble: true },
      );
    });

    await waitFor(() => {
      expect(result.current.messages.some((m) => m.practiceData)).toBe(true);
    });

    const lastStructured = result.current.messages.filter((m) => m.practiceData || m.socraticData).pop();
    expect(lastStructured.practiceData).toBeTruthy();
    expect(lastStructured.socraticData).toBeUndefined();
  });
});
