/**
 * PostResponseActions — mounts GuidedActionCard + LearningPathStepper together.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PostResponseActions } from '../../src/kapsul/chat-mvp/PostResponseActions.jsx';

vi.mock('../../src/kapsul/chat-mvp/GuidedActionCard.jsx', () => ({
  GuidedActionCard: () => <div data-testid="guided-action-card">guided</div>,
}));

vi.mock('../../src/kapsul/chat-mvp/LearningPathStepper.jsx', () => ({
  LearningPathStepper: () => <div data-testid="learning-path-stepper">stepper</div>,
}));

describe('PostResponseActions', () => {
  const baseProps = {
    conceptId: 'concept-1',
    turnId: 'turn-1',
    onInsertPrompt: vi.fn(),
    onModeChange: vi.fn(),
    currentMode: 'explain',
    visible: true,
  };

  it('renders both children when visible with conceptId and turnId', () => {
    render(<PostResponseActions {...baseProps} />);
    expect(screen.getByTestId('post-response-actions')).toBeTruthy();
    expect(screen.getByTestId('guided-action-card')).toBeTruthy();
    expect(screen.getByTestId('learning-path-stepper')).toBeTruthy();
  });

  it('returns null when visible=false', () => {
    const { container } = render(
      <PostResponseActions {...baseProps} visible={false} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('returns null when conceptId is null', () => {
    const { container } = render(
      <PostResponseActions {...baseProps} conceptId={null} turnId="turn-1" />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders stepper only when turnId is missing but conceptId is set', () => {
    render(
      <PostResponseActions {...baseProps} turnId={null} />,
    );
    expect(screen.queryByTestId('guided-action-card')).toBeNull();
    expect(screen.getByTestId('learning-path-stepper')).toBeTruthy();
  });
});
