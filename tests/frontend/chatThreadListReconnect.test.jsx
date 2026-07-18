/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { ChatThreadList } from '../../src/kapsul/chat-mvp/ChatThreadList.jsx';

vi.mock('../../src/kapsul/auth/AuthContext.jsx', () => ({
  useAuth: () => ({
    loading: false,
    token: 'test-token',
    user: { id: 'u1' },
  }),
}));

const listLibrarySessions = vi.fn();

vi.mock('../../src/kapsul/chat-mvp/api.js', () => ({
  listLibrarySessions: (...args) => listLibrarySessions(...args),
  getApiAuthToken: () => 'test-token',
  archiveLibrarySession: vi.fn(),
  renameLibrarySession: vi.fn(),
  requestNewLibraryChat: vi.fn(),
  selectLibrarySession: vi.fn(),
  readLibrarySessionId: () => null,
  LIBRARY_SESSIONS_CHANGED: 'kapsul:library-sessions-changed',
}));

describe('ChatThreadList reconnect handling', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    listLibrarySessions.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows reconnecting copy on listLibrarySessions timeout, not Not signed in', async () => {
    const timeoutErr = new Error('TIMEOUT');
    timeoutErr.isTimeout = true;
    listLibrarySessions.mockRejectedValue(timeoutErr);

    render(<ChatThreadList fr={false} />);

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('Kapsul is reconnecting');
    });

    expect(screen.queryByText(/Not signed in/i)).toBeNull();
  });
});
