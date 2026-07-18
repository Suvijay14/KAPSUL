import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import 'katex/dist/katex.min.css';
import { MathText } from '../../src/kapsul/chat-mvp/MathText.jsx';

describe('MathText', () => {
  it('renders inline LaTeX with KaTeX markup', () => {
    const { container } = render(
      <MathText content="Le taux forward : $F = S \\times \\frac{1+i_d}{1+i_f}$" />,
    );
    expect(container.querySelector('.katex')).toBeTruthy();
    expect(screen.getByText(/1\+i_d/i)).toBeTruthy();
  });

  it('renders display math blocks', () => {
    const { container } = render(
      <MathText content="$$F = S \\times \\frac{1+i_d}{1+i_f}$$" />,
    );
    expect(container.querySelector('.katex-display, .katex')).toBeTruthy();
  });
});
