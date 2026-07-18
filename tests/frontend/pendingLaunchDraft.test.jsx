/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { StudentChatPanel } from '../../src/kapsul/chat-mvp/StudentChatPanel.jsx';
import { chatPersist } from '../../src/kapsul/chat-mvp/chatPersist.js';

vi.mock('../../src/kapsul/shell.jsx', () => ({
  useKapsul: () => ({
    lang: 'fr',
    t: { chatAskKapsul: 'Demander à Kapsul' },
  }),
}));

vi.mock('../../src/kapsul/useVisualViewportInset.js', () => ({
  useVisualViewportInset: () => 0,
}));

vi.mock('../../src/kapsul/LanguageSwitcher.jsx', () => ({
  LanguageSwitcher: () => null,
}));

vi.mock('../../src/kapsul/chat-mvp/api.js', () => ({
  addDocumentBlock: vi.fn(),
}));

vi.mock('../../src/kapsul/chat-mvp/GuidedActionCard.jsx', () => ({
  GuidedActionCard: () => null,
}));

vi.mock('../../src/kapsul/chat-mvp/LearningPathStepper.jsx', () => ({
  LearningPathStepper: () => null,
}));

function renderPanel(props = {}) {
  return render(
    <StudentChatPanel
      mode="recall"
      onModeChange={vi.fn()}
      onSend={vi.fn()}
      fr
      apiMessages={[]}
      {...props}
    />,
  );
}

describe('StudentChatPanel pending launch draft', () => {
  beforeEach(() => {
    chatPersist.pendingDraftPrompt = '';
    chatPersist.pendingLaunch = null;
    chatPersist.pendingLaunchMeta = null;
  });

  it('inserts a complete seed prompt into the composer', async () => {
    const onSeedPromptApplied = vi.fn();
    const prompt = 'Lance une session de révision sur Balance des paiements.';

    renderPanel({
      seedPrompt: prompt,
      seedPromptKey: 1,
      onSeedPromptApplied,
    });

    const textarea = screen.getByRole('textbox');
    await waitFor(() => {
      expect(textarea.value).toBe(prompt);
    });
    expect(onSeedPromptApplied).toHaveBeenCalled();
    expect(chatPersist.pendingDraftPrompt).toBe('');
  });

  it('re-applies pending draft when sessionKey changes during a launch', async () => {
    const prompt = 'Lance une session de révision sur Balance des paiements.';

    const { rerender } = renderPanel({ sessionKey: 'session-a' });
    expect(screen.getByRole('textbox').value).toBe('');

    chatPersist.pendingDraftPrompt = prompt;

    rerender(
      <StudentChatPanel
        mode="recall"
        onModeChange={vi.fn()}
        onSend={vi.fn()}
        fr
        apiMessages={[]}
        sessionKey="session-b"
        seedPrompt={prompt}
        seedPromptKey={2}
        onSeedPromptApplied={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('textbox').value).toBe(prompt);
    });
    expect(chatPersist.pendingDraftPrompt).toBe('');
  });

  it('re-applies when seedPromptKey increments for a new concept', async () => {
    const first = 'Lance une session de révision sur Balance des paiements.';
    const second = 'Lance une session de révision sur Risque de change.';

    const { rerender } = renderPanel({
      seedPrompt: first,
      seedPromptKey: 1,
      onSeedPromptApplied: vi.fn(),
    });

    await waitFor(() => {
      expect(screen.getByRole('textbox').value).toBe(first);
    });

    rerender(
      <StudentChatPanel
        mode="recall"
        onModeChange={vi.fn()}
        onSend={vi.fn()}
        fr
        apiMessages={[]}
        seedPrompt={second}
        seedPromptKey={2}
        onSeedPromptApplied={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole('textbox').value).toBe(second);
    });
    expect(screen.getByRole('textbox').value).not.toMatch(/Balance des paiements/);
  });
});
