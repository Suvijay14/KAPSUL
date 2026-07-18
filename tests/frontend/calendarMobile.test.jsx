/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { StudentCalendarScreen } from '../../src/kapsul/student/StudentCalendarScreen.jsx';

vi.mock('../../src/kapsul/shell.jsx', () => ({
  KAPSUL_THEME: { v1: { bg: '#fff', surface: '#fff', surfaceAlt: '#f8fafc', border: '#e2e8f0', text: '#0f172a', textMuted: '#64748b', textFaint: '#94a3b8', primary: '#2563eb', primarySoft: '#eff6ff' } },
  useKapsul: () => ({ version: 'v1', lang: 'en', setScreen: vi.fn() }),
}));

vi.mock('../../src/demo/demoMode.jsx', () => ({
  useDemoMode: () => ({ demoMode: false }),
}));

vi.mock('../../src/kapsul/auth/AuthContext.jsx', () => ({
  useAuth: () => ({ user: { id: 'u1' } }),
}));

vi.mock('../../src/kapsul/student/useLearningState.jsx', () => ({
  useLearningState: () => ({
    reviews: [{
      id: 'rev-1',
      concept_id: 'c1',
      concept_name: 'PPP',
      scheduled_for: '2026-07-20',
      review_type: 'recall',
    }],
    state: { daily_priorities: [] },
    reviewsFetchFailed: false,
    reload: vi.fn(),
  }),
}));

vi.mock('../../src/kapsul/chat-mvp/api.js', () => ({
  fetchScheduledReviews: vi.fn(() => Promise.resolve({
    reviews: [{
      id: 'rev-1',
      concept_id: 'c1',
      concept_name: 'PPP',
      scheduled_for: '2026-07-20',
      review_type: 'recall',
    }],
  })),
  createScheduledReview: vi.fn(),
  updateScheduledReview: vi.fn(() => Promise.resolve({ ok: true })),
}));

vi.mock('../../src/kapsul/learningNotify.js', () => ({
  notifyLearningUpdated: vi.fn(),
}));

vi.mock('../../src/kapsul/useIsMobile.js', () => ({
  useIsMobile: () => true,
}));

describe('StudentCalendarScreen mobile reschedule', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-07-18T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens move sheet on chip tap and reschedules via day picker', async () => {
    const { updateScheduledReview } = await import('../../src/kapsul/chat-mvp/api.js');
    render(<StudentCalendarScreen />);

    await waitFor(() => {
      expect(screen.getByTestId('cal-chip-rev-1')).toBeTruthy();
    });

    fireEvent.click(screen.getByTestId('cal-chip-rev-1'));
    expect(screen.getByTestId('move-review-sheet')).toBeTruthy();

    fireEvent.click(screen.getByTestId('move-review-day-22'));

    await waitFor(() => {
      expect(updateScheduledReview).toHaveBeenCalledWith('rev-1', { scheduledFor: '2026-07-22' });
    });
  });
});
