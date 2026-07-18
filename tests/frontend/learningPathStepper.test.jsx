/**
 * LearningPathStepper — headless UI tests (Vitest + Testing Library).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { fetchLearningPath } from '../../src/kapsul/chat-mvp/api.js';
import { LearningPathStepper } from '../../src/kapsul/chat-mvp/LearningPathStepper.jsx';

vi.mock('../../src/kapsul/shell.jsx', () => ({
  useKapsul: () => ({
    lang: 'fr',
    t: {
      guidedMinutes: '{n} min',
      guidedAdviceTitle: 'Conseil de Kapsul',
      learningPathTipTitle: 'Conseil Kapsul',
      learningPathNotRequired: 'Non requis pour ce concept',
      guidedActionUnderstand: 'Comprendre',
      guidedActionApply: 'Appliquer',
      guidedActionTest: 'Tester',
      guidedActionMemorize: 'Mémoriser',
    },
  }),
}));

vi.mock('../../src/kapsul/chat-mvp/api.js', () => ({
  fetchLearningPath: vi.fn(),
}));

function samplePayload(overrides = {}) {
  return {
    current_stage: 'apply',
    tip: 'Tu as une explication — passe à la pratique guidée.',
    stages: [
      {
        action: 'understand',
        label: 'Comprendre',
        task_description: 'Commence par une explication claire de ce concept.',
        estimated_minutes: 5,
        completed: true,
        completed_at: '2026-07-01T10:00:00Z',
        applicable: true,
      },
      {
        action: 'apply',
        label: 'Appliquer',
        task_description: 'Complète un exercice guidé sur ce concept.',
        estimated_minutes: 8,
        completed: false,
        completed_at: null,
        applicable: true,
      },
      {
        action: 'test',
        label: 'Tester',
        task_description: 'Réponds à un mini-quiz sans aide.',
        estimated_minutes: 6,
        completed: false,
        completed_at: null,
        applicable: true,
      },
      {
        action: 'memorize',
        label: 'Mémoriser',
        task_description: 'Fais une session de mémorisation (flashcards) sur ce concept.',
        estimated_minutes: 5,
        completed: null,
        completed_at: null,
        applicable: false,
      },
    ],
    ...overrides,
  };
}

beforeEach(() => {
  vi.mocked(fetchLearningPath).mockReset();
});

describe('LearningPathStepper', () => {
  it('shows skeleton then stages with tip', async () => {
    vi.mocked(fetchLearningPath).mockImplementation(
      () => new Promise((resolve) => {
        setTimeout(() => resolve(samplePayload()), 20);
      }),
    );

    render(<LearningPathStepper conceptId="c1" />);
    expect(screen.getByTestId('learning-path-skeleton')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('learning-path-stepper')).toBeInTheDocument();
    });

    expect(screen.getByTestId('learning-path-stage-understand')).toHaveAttribute('data-completed', 'true');
    expect(screen.getByTestId('learning-path-stage-apply')).toHaveAttribute('data-current', 'true');
    expect(screen.getByText('Non requis pour ce concept')).toBeInTheDocument();
    expect(screen.getByTestId('learning-path-tip')).toHaveTextContent('Tu as une explication');
    expect(fetchLearningPath).toHaveBeenCalledWith('c1', { lang: 'fr' });
  });

  it('returns null when fetch fails', async () => {
    vi.mocked(fetchLearningPath).mockRejectedValue(new Error('network'));

    const { container } = render(<LearningPathStepper conceptId="c1" />);
    await waitFor(() => {
      expect(fetchLearningPath).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(container).toBeEmptyDOMElement();
    });
  });

  it('refetches on kapsul:learning-updated', async () => {
    vi.mocked(fetchLearningPath).mockResolvedValue(samplePayload());

    render(<LearningPathStepper conceptId="c1" />);
    await waitFor(() => {
      expect(fetchLearningPath).toHaveBeenCalledTimes(1);
    });

    window.dispatchEvent(new CustomEvent('kapsul:learning-updated', { detail: { reason: 'test' } }));

    await waitFor(() => {
      expect(fetchLearningPath).toHaveBeenCalledTimes(2);
    });
  });

  it('returns null without conceptId', () => {
    const { container } = render(<LearningPathStepper conceptId="" />);
    expect(container).toBeEmptyDOMElement();
  });
});
