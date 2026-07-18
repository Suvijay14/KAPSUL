import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  sanitizeMermaidSource,
  FALLBACK_MERMAID_SRC,
  resetMermaidInitForTests,
} from '../../src/kapsul/chat-mvp/mermaidConfig.js';

const renderMock = vi.fn();

vi.mock('mermaid', () => ({
  default: {
    initialize: vi.fn(),
    render: (...args) => renderMock(...args),
  },
}));

describe('mermaidConfig', () => {
  beforeEach(() => {
    renderMock.mockReset();
    resetMermaidInitForTests();
  });

  it('sanitizeMermaidSource strips script tags', () => {
    const src = 'flowchart TD\n  A[<script>alert(1)</script>] --> B[Ok]';
    expect(sanitizeMermaidSource(src)).not.toContain('<script');
  });

  it('renderMermaidSvg returns empty error for blank source', async () => {
    const { renderMermaidSvg } = await import('../../src/kapsul/chat-mvp/mermaidConfig.js');
    const result = await renderMermaidSvg('');
    expect(result.svg).toBe('');
    expect(result.error).toBe('empty');
  });

  it('renderMermaidSvg uses fallback when primary render fails', async () => {
    renderMock
      .mockRejectedValueOnce(new Error('Parse error'))
      .mockResolvedValueOnce({ svg: '<svg>fallback</svg>' });

    const { renderMermaidSvg } = await import('../../src/kapsul/chat-mvp/mermaidConfig.js');
    const result = await renderMermaidSvg('flowchart TD\n  BAD[[[', { allowFallback: true });
    expect(result.svg).toBe('<svg>fallback</svg>');
    expect(result.usedFallback).toBe(true);
    expect(renderMock.mock.calls[1][1]).toBe(FALLBACK_MERMAID_SRC);
  });

  it('renderMermaidSvg returns error when fallback disabled', async () => {
    renderMock.mockRejectedValueOnce(new Error('Parse error'));

    const { renderMermaidSvg } = await import('../../src/kapsul/chat-mvp/mermaidConfig.js');
    const result = await renderMermaidSvg('bad', { allowFallback: false });
    expect(result.svg).toBe('');
    expect(result.usedFallback).toBe(false);
    expect(result.error).toMatch(/Parse error/);
  });
});
