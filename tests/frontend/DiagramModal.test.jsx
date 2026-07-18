/** @vitest-environment jsdom */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { DiagramModal } from '../../src/kapsul/chat-mvp/DiagramModal.jsx';

vi.mock('../../src/kapsul/shell.jsx', () => ({
  useKapsul: () => ({
    t: {
      diagramModalBadge: 'DIAGRAM',
      diagramGeneratingTitle: 'Generating…',
      diagramSuggestionLabel: 'Suggestion: ',
      diagramLoading: 'Loading…',
      diagramGenerateFailed: 'Generation failed, try again.',
      diagramRenderFailed: 'Render failed, try again.',
      diagramEmptySource: 'Generation failed, try again.',
      diagramEmptyPreview: 'No preview',
      diagramRegenerate: 'Regenerate',
      diagramCancel: 'Cancel',
      diagramInsert: 'Add to document',
      diagramDefaultTitle: 'Diagram',
      diagramFallbackUsed: 'Fallback used',
    },
  }),
}));

vi.mock('../../src/kapsul/chat-mvp/mermaidConfig.js', () => ({
  renderMermaidSvg: vi.fn(async () => ({ svg: '', usedFallback: false, error: null })),
}));

describe('DiagramModal insert guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('disables Insert when mermaid source is empty', async () => {
    const generateDiagram = vi.fn().mockResolvedValue({
      title: 'Test',
      mermaidSrc: '',
      explanation: '',
    });

    render(
      <DiagramModal
        isOpen
        sessionId="s1"
        suggestionText="Add a diagram"
        sourceText="Some text"
        generateDiagram={generateDiagram}
        onInsert={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(generateDiagram).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(screen.getByText('Generation failed, try again.')).toBeTruthy();
    });

    const insertBtn = screen.getByRole('button', { name: 'Add to document' });
    expect(insertBtn.disabled).toBe(true);
  });
});
