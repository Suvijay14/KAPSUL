/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { StudentCalendarScreen } from '../../src/kapsul/student/StudentCalendarScreen.jsx';
import { chatPersist } from '../../src/kapsul/chat-mvp/chatPersist.js';

const setScreen = vi.fn();

vi.mock('../../src/kapsul/shell.jsx', () => ({
  KAPSUL_THEME: { v1: { bg: '#fff', surface: '#fff', surfaceAlt: '#f8fafc', border: '#e2e8f0', text: '#0f172a', textMuted: '#64748b', textFaint: '#94a3b8', primary: '#2563eb', primarySoft: '#eff6ff' } },
  useKapsul: () => ({ version: 'v1', lang: 'en', setScreen }),
}));

vi.mock('../../src/demo/demoMode.jsx', () => ({
  useDemoMode: () => ({ demoMode: false }),
}));

vi.mock('../../src/kapsul/auth/AuthContext.jsx', () => ({
  useAuth: () => ({ user: { id: 'u1' } }),
}));

const sampleReviews = [
  {
    id: 'rev-1',
    concept_id: 'c1',
    concept_name: 'BoP Identity',
    scheduled_for: '2026-07-18',
    review_type: 'recall',
  },
  {
    id: 'rev-2',
    concept_id: 'c2',
    concept_name: 'Flexible exchange',
    scheduled_for: '2026-07-18',
    review_type: 'recall',
  },
];

vi.mock('../../src/kapsul/student/useLearningState.jsx', () => ({
  useLearningState: () => ({
    reviews: sampleReviews,
    state: { daily_priorities: [] },
    reviewsFetchFailed: false,
    reload: vi.fn(),
  }),
}));

vi.mock('../../src/kapsul/chat-mvp/api.js', () => ({
  fetchScheduledReviews: vi.fn(() => Promise.resolve({ reviews: sampleReviews })),
  createScheduledReview: vi.fn(),
  updateScheduledReview: vi.fn(() => Promise.resolve({ ok: true })),
}));

vi.mock('../../src/kapsul/learningNotify.js', () => ({
  notifyLearningUpdated: vi.fn(),
}));

vi.mock('../../src/kapsul/useIsMobile.js', () => ({
  useIsMobile: () => false,
}));

describe('StudentCalendarScreen review navigation', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-07-18T12:00:00Z'));
    chatPersist.pendingLaunch = null;
    chatPersist.pendingDraftPrompt = '';
    chatPersist.pendingLaunchMeta = null;
    setScreen.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('Review now launches chat with bulk revision prompt', async () => {
    render(<StudentCalendarScreen />);

    await waitFor(() => {
      expect(screen.getByTestId('calendar-review-now')).toBeTruthy();
    });

    fireEvent.click(screen.getByTestId('calendar-review-now'));

    expect(setScreen).toHaveBeenCalledWith('chat');
    expect(chatPersist.pendingLaunch.mode).toBe('recall');
    expect(chatPersist.pendingLaunch.draftPrompt).toMatch(/BoP Identity/);
    expect(chatPersist.pendingLaunch.draftPrompt).toMatch(/Flexible exchange/);
  });

  it('per-concept arrow launches chat scoped to one concept', async () => {
    render(<StudentCalendarScreen />);

    await waitFor(() => {
      expect(screen.getByTestId('review-concept-rev-1')).toBeTruthy();
    });

    fireEvent.click(screen.getByTestId('review-concept-rev-1'));

    expect(setScreen).toHaveBeenCalledWith('chat');
    expect(chatPersist.pendingLaunch.conceptId).toBe('c1');
    expect(chatPersist.pendingLaunch.draftPrompt).toMatch(/BoP Identity/);
    expect(chatPersist.pendingLaunch.draftPrompt).not.toMatch(/Flexible exchange/);
    expect(chatPersist.pendingDraftPrompt).toMatch(/BoP Identity/);
  });
});
