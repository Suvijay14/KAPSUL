import ReactMarkdown from 'react-markdown';
import {
  MARKDOWN_MATH_REMARK_PLUGINS,
  MARKDOWN_MATH_REHYPE_PLUGINS,
} from './markdownMath.js';

const DEFAULT_COMPONENTS = {
  p: ({ children }) => <span style={{ display: 'inline' }}>{children}</span>,
};

/**
 * Inline markdown + LaTeX for structured JSON text fields (Socratic, Practice, etc.).
 * Wrap formulas in $...$ or $$...$$ per backend prompts.
 */
export function MathText({ content, style, className, components }) {
  if (!content) return null;

  return (
    <span style={style} className={className}>
      <ReactMarkdown
        remarkPlugins={MARKDOWN_MATH_REMARK_PLUGINS}
        rehypePlugins={MARKDOWN_MATH_REHYPE_PLUGINS}
        components={{ ...DEFAULT_COMPONENTS, ...components }}
      >
        {content}
      </ReactMarkdown>
    </span>
  );
}
