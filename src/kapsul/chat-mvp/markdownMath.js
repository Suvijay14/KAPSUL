import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

/** Shared remark/rehype plugins for markdown + LaTeX math rendering. */
export const MARKDOWN_MATH_REMARK_PLUGINS = [remarkGfm, remarkMath];
export const MARKDOWN_MATH_REHYPE_PLUGINS = [rehypeKatex];
