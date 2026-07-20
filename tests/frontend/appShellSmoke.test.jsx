/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { initI18n, i18n } from '../../src/kapsul/i18n/index.js';
import { KapsulProvider, SidebarV1, StudentDashboardScreen } from '../../src/kapsul/shell.jsx';
import { LearningStateProvider } from '../../src/kapsul/student/useLearningState.jsx';

vi.mock('../../src/kapsul/auth/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: { id: 'u1', role: 'student', full_name: 'Test User' },
    token: 'tok',
    loading: false,
    profile: { onboarding_completed: true, helper_mode_enabled: true, dismissed_tips: [] },
    profileLoading: false,
  }),
}));

vi.mock('../../src/demo/demoMode.jsx', () => ({
  useDemoMode: () => ({ demoMode: false }),
}));

vi.mock('../../src/kapsul/onboarding/HelperTipsContext.jsx', () => ({
  useHelperTips: () => ({ showTip: vi.fn() }),
}));

vi.mock('../../src/kapsul/student/useLearningState.jsx', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useLearningState: () => ({
      state: {
        source: 'fetch_failed',
        overall_mastery: null,
        cognitive_load: null,
        zpd_state: null,
        kpis: {},
        subjects: [],
        daily_priorities: [],
        interleaved_recommendation: null,
        concept_mastery: [],
      },
      reviews: [],
      reviewsFetchFailed: true,
      loading: false,
      reload: vi.fn(),
      masteryPct: null,
      loadPct: null,
      reviewHint: null,
      isComputed: false,
      hasMasteryData: false,
      isFetchFailed: true,
      isStale: false,
      conceptMastery: [],
    }),
  };
});

vi.mock('../../src/kapsul/chat-mvp/api.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getStudentLibrary: vi.fn(() => Promise.resolve({ documents: [] })),
    listLibrarySessions: vi.fn(() => Promise.resolve({ sessions: [] })),
    selectLibrarySession: vi.fn(),
    fetchOrchestratorRecommendation: vi.fn(() => Promise.resolve(null)),
    fetchLearningState: vi.fn(() => Promise.resolve({ ok: true, data: { source: 'no_data_yet', kpis: {}, subjects: [] } })),
    fetchScheduledReviews: vi.fn(() => Promise.resolve({ reviews: [] })),
    getApiAuthToken: vi.fn(() => 'tok'),
    subscribeLearningUpdates: vi.fn(() => Promise.resolve()),
    invalidateAuthCaches: vi.fn(),
  };
});

vi.mock('../../src/kapsul/student/useOrchestratorRecommendation.jsx', () => ({
  useOrchestratorRecommendation: () => ({
    recommendation: null,
    loading: false,
    reload: vi.fn(),
  }),
}));

describe('app shell smoke', () => {
  beforeEach(async () => {
    await initI18n('fr');
    sessionStorage.clear();
  });

  it('LearningStateProvider renders outside KapsulProvider without crashing', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => {
      render(
        <I18nextProvider i18n={i18n}>
          <LearningStateProvider>
            <div data-testid="learning-provider-child">ok</div>
          </LearningStateProvider>
        </I18nextProvider>,
      );
    }).not.toThrow();

    expect(screen.getByTestId('learning-provider-child')).toBeTruthy();
    consoleError.mockRestore();
  });

  it('renders StudentDashboardScreen without throwing when learning fetch failed', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => {
      render(
        <KapsulProvider initial={{ version: 'v1', role: 'student', screen: 'dashboard', lang: 'fr' }}>
          <StudentDashboardScreen />
        </KapsulProvider>,
      );
    }).not.toThrow();

    expect(screen.queryByText(/Something went wrong/i)).toBeNull();
    expect(consoleError).not.toHaveBeenCalledWith(
      expect.stringMatching(/KAPSUL CRASH/i),
      expect.anything(),
    );

    consoleError.mockRestore();
  });

  it('renders SidebarV1 with ChatThreadList without throwing', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => {
      render(
        <KapsulProvider initial={{ version: 'v1', role: 'student', screen: 'dashboard', lang: 'fr' }}>
          <SidebarV1 />
        </KapsulProvider>,
      );
    }).not.toThrow();

    expect(consoleError).not.toHaveBeenCalledWith(
      expect.stringMatching(/KAPSUL CRASH/i),
      expect.anything(),
    );
    consoleError.mockRestore();
  });

});
