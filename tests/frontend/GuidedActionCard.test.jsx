/**
 * GuidedActionCard — headless UI tests (Vitest + Testing Library).
 * API boundary mocked; no network.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  fetchNextActionRecommendation,
  selectActionRecommendation,
} from '../../src/kapsul/chat-mvp/api.js';
import { GuidedActionCard } from '../../src/kapsul/chat-mvp/GuidedActionCard.jsx';

vi.mock('../../src/kapsul/shell.jsx', () => ({
  useKapsul: () => ({
    lang: 'en',
    t: {
      guidedAdviceTitle: "Kapsul's advice",
      guidedRecommendedBadge: 'Recommended',
      guidedWhyLabel: 'Why',
      guidedRecommendedLabel: 'Recommended',
      guidedTimeLabel: 'Time',
      guidedMinutes: '{n} min',
      guidedDoThis: 'Do this',
      guidedSeeOptions: 'See other options',
      guidedHideOptions: 'Hide options',
      guidedActionUnderstand: 'Understand',
      guidedActionApply: 'Apply',
      guidedActionTest: 'Test',
      guidedActionMemorize: 'Memorize',
      guidedActionContinue: 'Continue',
      guidedModeSwitchTitle: 'Switch to {mode} mode to apply this concept?',
      guidedModeSwitchConfirm: 'Confirm',
      guidedModeSwitchStay: 'Stay in current mode',
    },
  }),
}));

vi.mock('../../src/kapsul/auth/AuthContext.jsx', () => ({
  useAuth: () => ({ user: { id: 'test-user' } }),
}));

vi.mock('../../src/kapsul/chat-mvp/api.js', () => ({
  fetchNextActionRecommendation: vi.fn(),
  selectActionRecommendation: vi.fn(),
  postLearningEvent: vi.fn(() => Promise.resolve()),
}));

const OTHER_ACTIONS = [
  { recommended_action: 'apply', action_label: 'Apply', prompt_text: 'Apply prompt' },
  { recommended_action: 'test', action_label: 'Test', prompt_text: 'Test prompt' },
  { recommended_action: 'memorize', action_label: 'Memorize', prompt_text: 'Memorize prompt' },
  { recommended_action: 'continue', action_label: 'Continue', prompt_text: 'Continue prompt' },
];

function successPayload(overrides = {}) {
  return {
    id: 'rec-1',
    recommended_action: 'understand',
    action_label: 'Understand',
    rationale_text: 'You need a clearer base.',
    why_text: 'No quiz evidence yet.',
    prompt_text: 'Explain the FX risk basics step by step.',
    estimated_time_minutes: 5,
    other_actions: OTHER_ACTIONS,
    ...overrides,
  };
}

function renderWithAnswer(ui) {
  return render(
    <div>
      <div data-testid="assistant-answer">Assistant answer stays here</div>
      {ui}
    </div>,
  );
}

beforeEach(() => {
  vi.mocked(fetchNextActionRecommendation).mockReset();
  vi.mocked(selectActionRecommendation).mockReset();
});

describe('GuidedActionCard', () => {
  it('loading → SkeletonCard; assistant answer above stays visible (not overlaid)', async () => {
    let resolveFetch;
    vi.mocked(fetchNextActionRecommendation).mockReturnValue(
      new Promise((resolve) => { resolveFetch = resolve; }),
    );

    renderWithAnswer(
      <GuidedActionCard turnId="t1" conceptId="c1" onInsertPrompt={vi.fn()} currentMode="explain" />,
    );

    const skeleton = await screen.findByTestId('guided-action-skeleton');
    expect(skeleton).toBeInTheDocument();
    expect(screen.getByTestId('assistant-answer')).toBeInTheDocument();
    expect(screen.getByTestId('assistant-answer')).toHaveTextContent('Assistant answer stays here');

    expect(skeleton.style.position).not.toBe('fixed');
    expect(skeleton.style.position).not.toBe('absolute');

    resolveFetch(successPayload());
    await waitFor(() => {
      expect(screen.getByTestId('guided-action-card')).toBeInTheDocument();
    });
    expect(screen.getByTestId('assistant-answer')).toBeInTheDocument();
  });

  it('success → card renders with exactly one recommended action', async () => {
    vi.mocked(fetchNextActionRecommendation).mockResolvedValue(successPayload());

    render(
      <GuidedActionCard turnId="t1" conceptId="c1" onInsertPrompt={vi.fn()} currentMode="explain" />,
    );

    const card = await screen.findByTestId('guided-action-card');
    expect(within(card).getByText('Recommended')).toBeInTheDocument();
    expect(within(card).getByText('Understand')).toBeInTheDocument();
    expect(within(card).queryByText('Apply')).not.toBeInTheDocument();
    expect(fetchNextActionRecommendation).toHaveBeenCalledTimes(1);
  });

  it('API failure → returns null cleanly (no crash, no error UI)', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(fetchNextActionRecommendation).mockRejectedValue(new Error('network down'));

    const { container } = render(
      <GuidedActionCard turnId="t1" conceptId="c1" onInsertPrompt={vi.fn()} currentMode="explain" />,
    );

    await waitFor(() => {
      expect(fetchNextActionRecommendation).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(screen.queryByTestId('guided-action-skeleton')).not.toBeInTheDocument();
      expect(screen.queryByTestId('guided-action-card')).not.toBeInTheDocument();
    });
    expect(container.querySelector('[role="alert"]')).toBeNull();
    errSpy.mockRestore();
  });

  it('missing turnId or conceptId → returns null (no fetch)', () => {
    const { container: c1 } = render(
      <GuidedActionCard turnId={null} conceptId="c1" onInsertPrompt={vi.fn()} />,
    );
    expect(c1).toBeEmptyDOMElement();
    expect(fetchNextActionRecommendation).not.toHaveBeenCalled();

    const { container: c2 } = render(
      <GuidedActionCard turnId="t1" conceptId="" onInsertPrompt={vi.fn()} />,
    );
    expect(c2).toBeEmptyDOMElement();
    expect(fetchNextActionRecommendation).not.toHaveBeenCalled();
  });

  it('same-mode "Do this" → no modal, inserts prompt, does NOT auto-send', async () => {
    const user = userEvent.setup();
    const onInsertPrompt = vi.fn();
    const onModeChange = vi.fn();
    const sendMessage = vi.fn();
    vi.mocked(fetchNextActionRecommendation).mockResolvedValue(successPayload({
      recommended_action: 'understand',
      prompt_text: 'Explain the FX risk basics step by step.',
    }));
    vi.mocked(selectActionRecommendation).mockResolvedValue({});

    render(
      <GuidedActionCard
        turnId="t1"
        conceptId="c1"
        currentMode="explain"
        onModeChange={onModeChange}
        onInsertPrompt={onInsertPrompt}
      />,
    );

    await screen.findByTestId('guided-action-card');
    await user.click(screen.getByRole('button', { name: 'Do this' }));

    expect(screen.queryByTestId('guided-mode-switch-modal')).not.toBeInTheDocument();
    expect(onModeChange).not.toHaveBeenCalled();
    expect(onInsertPrompt).toHaveBeenCalledTimes(1);
    expect(onInsertPrompt).toHaveBeenCalledWith('Explain the FX risk basics step by step.');
    expect(sendMessage).not.toHaveBeenCalled();
    expect(selectActionRecommendation).toHaveBeenCalledWith(
      'rec-1',
      'Explain the FX risk basics step by step.',
      'same_mode',
    );
  });

  it('different-mode "Do this" → modal appears; no mode/prompt change yet', async () => {
    const user = userEvent.setup();
    const onInsertPrompt = vi.fn();
    const onModeChange = vi.fn();
    vi.mocked(fetchNextActionRecommendation).mockResolvedValue(successPayload({
      recommended_action: 'apply',
      action_label: 'Apply',
      prompt_text: 'Apply FX risk to this case.',
      rationale_text: 'Practice will lock it in.',
    }));

    render(
      <GuidedActionCard
        turnId="t1"
        conceptId="c1"
        currentMode="explain"
        onModeChange={onModeChange}
        onInsertPrompt={onInsertPrompt}
      />,
    );

    await screen.findByTestId('guided-action-card');
    await user.click(screen.getByRole('button', { name: 'Do this' }));

    const modal = await screen.findByTestId('guided-mode-switch-modal');
    expect(modal).toHaveTextContent('Switch to Practice mode to apply this concept?');
    expect(modal).toHaveTextContent('Practice will lock it in.');
    expect(onInsertPrompt).not.toHaveBeenCalled();
    expect(onModeChange).not.toHaveBeenCalled();
  });

  it('confirm → mode changed + prompt inserted, not auto-sent', async () => {
    const user = userEvent.setup();
    const onInsertPrompt = vi.fn();
    const onModeChange = vi.fn();
    vi.mocked(fetchNextActionRecommendation).mockResolvedValue(successPayload({
      recommended_action: 'apply',
      prompt_text: 'Apply FX risk to this case.',
    }));
    vi.mocked(selectActionRecommendation).mockResolvedValue({});

    render(
      <GuidedActionCard
        turnId="t1"
        conceptId="c1"
        currentMode="explain"
        onModeChange={onModeChange}
        onInsertPrompt={onInsertPrompt}
      />,
    );

    await screen.findByTestId('guided-action-card');
    await user.click(screen.getByRole('button', { name: 'Do this' }));
    await screen.findByTestId('guided-mode-switch-modal');
    await user.click(screen.getByTestId('guided-mode-confirm'));

    expect(onModeChange).toHaveBeenCalledTimes(1);
    expect(onModeChange).toHaveBeenCalledWith('practice');
    expect(onInsertPrompt).toHaveBeenCalledWith('Apply FX risk to this case.');
    expect(selectActionRecommendation).toHaveBeenCalledWith(
      'rec-1',
      'Apply FX risk to this case.',
      'confirmed',
    );
    expect(screen.queryByTestId('guided-mode-switch-modal')).not.toBeInTheDocument();
  });

  it('decline → prompt inserted, mode unchanged', async () => {
    const user = userEvent.setup();
    const onInsertPrompt = vi.fn();
    const onModeChange = vi.fn();
    vi.mocked(fetchNextActionRecommendation).mockResolvedValue(successPayload({
      recommended_action: 'test',
      prompt_text: 'Quiz me on FX risk.',
    }));
    vi.mocked(selectActionRecommendation).mockResolvedValue({});

    render(
      <GuidedActionCard
        turnId="t1"
        conceptId="c1"
        currentMode="explain"
        onModeChange={onModeChange}
        onInsertPrompt={onInsertPrompt}
      />,
    );

    await screen.findByTestId('guided-action-card');
    await user.click(screen.getByRole('button', { name: 'Do this' }));
    await screen.findByTestId('guided-mode-switch-modal');
    await user.click(screen.getByTestId('guided-mode-stay'));

    expect(onModeChange).not.toHaveBeenCalled();
    expect(onInsertPrompt).toHaveBeenCalledWith('Quiz me on FX risk.');
    expect(selectActionRecommendation).toHaveBeenCalledWith(
      'rec-1',
      'Quiz me on FX risk.',
      'declined',
    );
  });

  it('escape → same as decline', async () => {
    const user = userEvent.setup();
    const onInsertPrompt = vi.fn();
    const onModeChange = vi.fn();
    vi.mocked(fetchNextActionRecommendation).mockResolvedValue(successPayload({
      recommended_action: 'memorize',
      prompt_text: 'Flashcards on FX risk.',
    }));
    vi.mocked(selectActionRecommendation).mockResolvedValue({});

    render(
      <GuidedActionCard
        turnId="t1"
        conceptId="c1"
        currentMode="explain"
        onModeChange={onModeChange}
        onInsertPrompt={onInsertPrompt}
      />,
    );

    await screen.findByTestId('guided-action-card');
    await user.click(screen.getByRole('button', { name: 'Do this' }));
    await screen.findByTestId('guided-mode-switch-modal');
    await user.keyboard('{Escape}');

    expect(onModeChange).not.toHaveBeenCalled();
    expect(onInsertPrompt).toHaveBeenCalledWith('Flashcards on FX risk.');
    expect(selectActionRecommendation).toHaveBeenCalledWith(
      'rec-1',
      'Flashcards on FX risk.',
      'declined',
    );
  });

  it('"See other options" → expands the other four actions', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchNextActionRecommendation).mockResolvedValue(successPayload());

    render(
      <GuidedActionCard turnId="t1" conceptId="c1" onInsertPrompt={vi.fn()} currentMode="explain" />,
    );

    const card = await screen.findByTestId('guided-action-card');
    await user.click(within(card).getByRole('button', { name: 'See other options' }));

    expect(within(card).getByRole('button', { name: 'Apply' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Test' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Memorize' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Continue' })).toBeInTheDocument();
  });
});
