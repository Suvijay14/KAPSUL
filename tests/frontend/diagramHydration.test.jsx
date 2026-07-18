import { describe, it, expect, vi, beforeEach } from 'vitest';
import { isDiagramWorthySuggestion } from '../../src/kapsul/chat-mvp/diagramUtils.js';

describe('isDiagramWorthySuggestion', () => {
  it('respects server diagram_worthy flag', () => {
    expect(isDiagramWorthySuggestion({ diagram_worthy: true, text: 'anything' })).toBe(true);
    expect(isDiagramWorthySuggestion({ diagram_worthy: false, text: 'schéma du flux' })).toBe(false);
  });

  it('matches French diagram keywords client-side', () => {
    expect(isDiagramWorthySuggestion({ text: 'Ajouter un schéma du processus' })).toBe(true);
    expect(isDiagramWorthySuggestion({ text: 'Citer une étude récente' })).toBe(false);
  });
});

describe('EditorPanel diagram hydration', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('loads persisted diagram blocks on mount', async () => {
    const getDocument = vi.fn().mockResolvedValue({
      blocks: [{
        id: 'block-1',
        block_type: 'diagram',
        content: {
          title: 'Cycle de trésorerie',
          svgData: '<svg data-testid="saved-diagram"></svg>',
          explanation: 'Vue synthétique',
        },
      }],
    });
    const fetchSuggestions = vi.fn().mockResolvedValue({ suggestions: [] });

    vi.doMock('../../src/kapsul/chat-mvp/api.js', () => ({
      fetchSuggestions,
      getDocument,
      generateDiagram: vi.fn(),
      addDocumentBlock: vi.fn(),
    }));

    vi.doMock('../../src/kapsul/shell.jsx', () => ({
      useKapsul: () => ({
        lang: 'en',
        t: {
          kapsulEditor: 'Editor',
          msWord: 'Word',
          notion: 'Notion',
          preview: 'Preview',
          edit: 'Edit',
          autoSaved: 'Saved',
          masterMdSessionRag: 'MASTER MD',
          sessionDocument: 'Doc',
          aggregatedCourses: 'Courses',
          analyzedDocuments: 'Docs',
          analyzingDocument: 'Analyzing…',
          generatedDiagrams: 'GENERATED DIAGRAMS',
          kapsulSuggestion: 'SUGGESTION',
          addBtn: '+ Add',
          transformToDiagram: '+ Diagram',
          ignore: 'Ignore',
          diagramInsertFailed: 'Insert failed',
          diagramNotPersisted: 'Not saved',
          diagramModalBadge: 'DIAGRAM',
          diagramGeneratingTitle: 'Generating…',
          diagramSuggestionLabel: 'Suggestion: ',
          diagramLoading: 'Loading…',
          diagramGenerateFailed: 'Failed',
          diagramRenderFailed: 'Render failed',
          diagramFallbackUsed: 'Fallback',
          diagramEmptySource: 'Empty',
          diagramEmptyPreview: 'No preview',
          diagramRegenerate: 'Regenerate',
          diagramCancel: 'Cancel',
          diagramInsert: 'Insert',
          diagramDefaultTitle: 'Diagram',
        },
      }),
    }));

    vi.doMock('../../src/demo/demoMode.jsx', () => ({
      useDemoMode: () => ({ demoMode: false }),
    }));

    vi.doMock('../../src/kapsul/student/sidebarFeatureFlags.js', () => ({
      STUDENT_SIDEBAR_FLAGS: { word: false, ppt: false, excel: false },
    }));

    const { render, screen, waitFor } = await import('@testing-library/react');
    const { EditorPanel } = await import('../../src/kapsul/chat-mvp/EditorPanel.jsx');

    render(
      <EditorPanel
        sessionId="session-1"
        content={`# Finance\n\n${'Cash flow analysis. '.repeat(20)}`}
        docTitle="Finance"
      />,
    );

    await waitFor(() => {
      expect(getDocument).toHaveBeenCalledWith('session-1');
    });

    await waitFor(() => {
      expect(screen.getByText('GENERATED DIAGRAMS')).toBeTruthy();
      expect(screen.getByText(/Cycle de trésorerie/)).toBeTruthy();
    });
  });
});
