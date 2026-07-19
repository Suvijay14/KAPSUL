/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { HelperTipsProvider, useHelperTips } from '../../src/kapsul/onboarding/HelperTipsContext.jsx';
import { StudentCalendarScreen } from '../../src/kapsul/student/StudentCalendarScreen.jsx';
import { HubFirstRunGuide } from '../../src/kapsul/student/HubFirstRunGuide.jsx';

const authState = {
  user: { id: 'u1', role: 'student' },
  token: 'tok',
  profile: {
    onboarding_completed: true,
    helper_mode_enabled: true,
    dismissed_tips: [],
  },
  setProfile: vi.fn((fn) => {
    if (typeof fn === 'function') authState.profile = fn(authState.profile);
  }),
};

vi.mock('../../src/kapsul/auth/AuthContext.jsx', () => ({
  useAuth: () => authState,
}));

vi.mock('../../src/kapsul/onboarding/onboardingApi.js', () => ({
  isOnboardingComplete: (profile) => profile?.onboarding_completed === true,
  dismissTipForUser: vi.fn(() => Promise.resolve({ ok: true })),
}));

vi.mock('react-i18next', () => ({
  useTranslation: (ns) => ({
    t: (key) => (ns === 'hub' ? `hub:${key}` : key),
  }),
}));

vi.mock('../../src/kapsul/useIsMobile.js', () => ({
  useIsMobile: () => false,
}));

vi.mock('../../src/kapsul/shell.jsx', () => ({
  KAPSUL_THEME: {
    v1: {
      bg: '#fff', surface: '#fff', surfaceAlt: '#f8fafc', border: '#e2e8f0',
      text: '#0f172a', textMuted: '#64748b', textFaint: '#94a3b8', primary: '#2563eb',
    },
  },
  useKapsul: () => ({ version: 'v1', lang: 'en', setScreen: vi.fn() }),
}));

vi.mock('../../src/demo/demoMode.jsx', () => ({
  useDemoMode: () => ({ demoMode: false }),
}));

vi.mock('../../src/kapsul/student/useLearningState.jsx', () => ({
  useLearningState: () => ({
    reviews: [],
    state: { daily_priorities: [] },
    reviewsFetchFailed: false,
    reload: vi.fn(),
  }),
}));

vi.mock('../../src/kapsul/chat-mvp/api.js', () => ({
  fetchScheduledReviews: vi.fn(() => Promise.resolve({ reviews: [] })),
  createScheduledReview: vi.fn(),
  updateScheduledReview: vi.fn(),
}));

vi.mock('../../src/kapsul/learningNotify.js', () => ({
  notifyLearningUpdated: vi.fn(),
}));

function ScreenTipProbe({ tipId }) {
  const { showTip } = useHelperTips();
  useEffect(() => {
    showTip(tipId);
  }, [showTip, tipId]);
  return null;
}

describe('Helper tip screen triggers', () => {
  beforeEach(() => {
    authState.profile = {
      onboarding_completed: true,
      helper_mode_enabled: true,
      dismissed_tips: [],
    };
  });

  it('StudentCalendarScreen fires tip_calendar_open when helper on', async () => {
    render(
      <HelperTipsProvider>
        <StudentCalendarScreen />
      </HelperTipsProvider>,
    );
    expect(await screen.findByRole('status')).toHaveAttribute(
      'data-tip-id',
      'tip_calendar_open',
    );
  });

  it('hub first visit tip appears via showTip', () => {
    render(
      <HelperTipsProvider>
        <ScreenTipProbe tipId="tip_hub_first_visit" />
      </HelperTipsProvider>,
    );
    expect(screen.getByRole('status')).toHaveAttribute(
      'data-tip-id',
      'tip_hub_first_visit',
    );
  });

  it('subjects first visit tip appears via showTip', () => {
    render(
      <HelperTipsProvider>
        <ScreenTipProbe tipId="tip_subjects_first_visit" />
      </HelperTipsProvider>,
    );
    expect(screen.getByRole('status')).toHaveAttribute(
      'data-tip-id',
      'tip_subjects_first_visit',
    );
  });

  it('chat first open tip appears on library-style mount probe', () => {
    render(
      <HelperTipsProvider>
        <ScreenTipProbe tipId="tip_chat_first_open" />
      </HelperTipsProvider>,
    );
    expect(screen.getByRole('status')).toHaveAttribute(
      'data-tip-id',
      'tip_chat_first_open',
    );
  });

  it('editor diagram tip appears when doc strip would be visible', () => {
    function EditorStripProbe() {
      const { showTip } = useHelperTips();
      useEffect(() => {
        showTip('tip_editor_diagram');
      }, [showTip]);
      return null;
    }
    render(
      <HelperTipsProvider>
        <EditorStripProbe />
      </HelperTipsProvider>,
    );
    expect(screen.getByRole('status')).toHaveAttribute(
      'data-tip-id',
      'tip_editor_diagram',
    );
  });
});

describe('HubFirstRunGuide', () => {
  const k = {
    surfaceAlt: '#f8fafc', border: '#e2e8f0', text: '#0f172a',
    textMuted: '#64748b', primary: '#2563eb',
  };

  beforeEach(() => {
    authState.profile = {
      onboarding_completed: true,
      helper_mode_enabled: false,
      dismissed_tips: [],
    };
  });

  it('renders when visible and not dismissed', () => {
    render(
      <HubFirstRunGuide
        visible
        k={k}
        isV2={false}
        onOpenChat={vi.fn()}
        onOpenSubjects={vi.fn()}
      />,
    );
    expect(screen.getByTestId('hub-first-run-guide')).toBeTruthy();
  });

  it('hides when hub_first_run_guide is dismissed', () => {
    authState.profile.dismissed_tips = ['hub_first_run_guide'];
    render(
      <HubFirstRunGuide
        visible
        k={k}
        isV2={false}
        onOpenChat={vi.fn()}
        onOpenSubjects={vi.fn()}
      />,
    );
    expect(screen.queryByTestId('hub-first-run-guide')).toBeNull();
  });
});
