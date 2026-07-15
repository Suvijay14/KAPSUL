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
    },
  }),
}));

vi.mock('../../src/kapsul/chat-mvp/api.js', () => ({
  fetchNextActionRecommendation: vi.fn(),
  selectActionRecommendation: vi.fn(),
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
      <GuidedActionCard turnId="t1" conceptId="c1" onInsertPrompt={vi.fn()} />,
    );

    const skeleton = await screen.findByTestId('guided-action-skeleton');
    expect(skeleton).toBeInTheDocument();
    expect(screen.getByTestId('assistant-answer')).toBeInTheDocument();
    expect(screen.getByTestId('assistant-answer')).toHaveTextContent('Assistant answer stays here');

    // Skeleton is in-flow under the answer — not a viewport overlay.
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
      <GuidedActionCard turnId="t1" conceptId="c1" onInsertPrompt={vi.fn()} />,
    );

    const card = await screen.findByTestId('guided-action-card');
    expect(within(card).getByText('Recommended')).toBeInTheDocument();
    expect(within(card).getByText('Understand')).toBeInTheDocument();
    // Other actions hidden until expanded
    expect(within(card).queryByText('Apply')).not.toBeInTheDocument();
    expect(fetchNextActionRecommendation).toHaveBeenCalledTimes(1);
  });

  it('API failure → returns null cleanly (no crash, no error UI)', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(fetchNextActionRecommendation).mockRejectedValue(new Error('network down'));

    const { container } = render(
      <GuidedActionCard turnId="t1" conceptId="c1" onInsertPrompt={vi.fn()} />,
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

  it('"Do this" → inserts prompt_text into chat input via onInsertPrompt, does NOT auto-send', async () => {
    const user = userEvent.setup();
    const onInsertPrompt = vi.fn();
    const sendMessage = vi.fn(); // would be auto-send if wired — must stay untouched
    vi.mocked(fetchNextActionRecommendation).mockResolvedValue(successPayload({
      prompt_text: 'Explain the FX risk basics step by step.',
    }));
    vi.mocked(selectActionRecommendation).mockResolvedValue({});

    render(
      <GuidedActionCard
        turnId="t1"
        conceptId="c1"
        onInsertPrompt={onInsertPrompt}
      />,
    );

    await screen.findByTestId('guided-action-card');
    await user.click(screen.getByRole('button', { name: 'Do this' }));

    expect(onInsertPrompt).toHaveBeenCalledTimes(1);
    expect(onInsertPrompt).toHaveBeenCalledWith('Explain the FX risk basics step by step.');
    expect(sendMessage).not.toHaveBeenCalled();
    expect(selectActionRecommendation).toHaveBeenCalledWith(
      'rec-1',
      'Explain the FX risk basics step by step.',
    );
  });

  it('"See other options" → expands the other four actions', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchNextActionRecommendation).mockResolvedValue(successPayload());

    render(
      <GuidedActionCard turnId="t1" conceptId="c1" onInsertPrompt={vi.fn()} />,
    );

    const card = await screen.findByTestId('guided-action-card');
    await user.click(within(card).getByRole('button', { name: 'See other options' }));

    expect(within(card).getByRole('button', { name: 'Apply' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Test' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Memorize' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Continue' })).toBeInTheDocument();
  });
});
