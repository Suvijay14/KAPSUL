/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { HelperTipsProvider, useHelperTips } from '../../src/kapsul/onboarding/HelperTipsContext.jsx';

const authState = {
  user: { id: 'u1' },
  token: 'tok',
  profile: {
    onboarding_completed: true,
    helper_mode_enabled: true,
    dismissed_tips: [],
  },
  setProfile: vi.fn(),
};

vi.mock('../../src/kapsul/auth/AuthContext.jsx', () => ({
  useAuth: () => authState,
}));

vi.mock('../../src/kapsul/onboarding/onboardingApi.js', () => ({
  isOnboardingComplete: (profile) => profile?.onboarding_completed === true,
  dismissTipForUser: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key }),
}));

vi.mock('../../src/kapsul/useIsMobile.js', () => ({
  useIsMobile: () => false,
}));

function TipTrigger({ tipId, onReady }) {
  const { showTip, activeTip } = useHelperTips();
  useEffect(() => {
    showTip(tipId);
    onReady?.(showTip);
  }, [showTip, tipId, onReady]);
  return activeTip ? <div data-testid="active-tip">{activeTip}</div> : null;
}

describe('HelperTipsContext', () => {
  beforeEach(() => {
    authState.profile = {
      onboarding_completed: true,
      helper_mode_enabled: true,
      dismissed_tips: [],
    };
    vi.spyOn(console, 'debug').mockImplementation(() => {});
  });

  it('suppresses when onboarding not done', () => {
    authState.profile.onboarding_completed = false;
    render(
      <HelperTipsProvider>
        <TipTrigger tipId="tip_chat_first_open" />
      </HelperTipsProvider>,
    );
    expect(screen.queryByTestId('active-tip')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('suppresses when helper mode off', () => {
    authState.profile.helper_mode_enabled = false;
    render(
      <HelperTipsProvider>
        <TipTrigger tipId="tip_chat_first_open" />
      </HelperTipsProvider>,
    );
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('suppresses when already dismissed', () => {
    authState.profile.dismissed_tips = ['tip_chat_first_open'];
    render(
      <HelperTipsProvider>
        <TipTrigger tipId="tip_chat_first_open" />
      </HelperTipsProvider>,
    );
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows tip when all conditions met', () => {
    render(
      <HelperTipsProvider>
        <TipTrigger tipId="tip_chat_first_open" />
      </HelperTipsProvider>,
    );
    expect(screen.getByRole('status')).toHaveAttribute('data-tip-id', 'tip_chat_first_open');
  });

  it('only one tip active at a time — first wins', () => {
    function DualTrigger() {
      const { showTip } = useHelperTips();
      useEffect(() => {
        showTip('tip_chat_first_open');
        showTip('tip_calendar_open');
      }, [showTip]);
      return null;
    }
    render(
      <HelperTipsProvider>
        <DualTrigger />
      </HelperTipsProvider>,
    );
    expect(screen.getByRole('status')).toHaveAttribute('data-tip-id', 'tip_chat_first_open');
    expect(screen.queryAllByRole('status')).toHaveLength(1);
  });
});

describe('HelperTipsContext dev logging', () => {
  beforeEach(() => {
    authState.profile = {
      onboarding_completed: true,
      helper_mode_enabled: false,
      dismissed_tips: [],
    };
    vi.spyOn(console, 'debug').mockImplementation(() => {});
  });

  it('logs suppression reason in dev when helper mode off', () => {
    render(
      <HelperTipsProvider>
        <TipTrigger tipId="tip_hub_first_visit" />
      </HelperTipsProvider>,
    );
    expect(console.debug).toHaveBeenCalledWith(
      '[helperTip] suppressed: tip_hub_first_visit — helper mode off',
    );
  });
});
