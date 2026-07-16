import { findSourceForCitation, sourceDisplayTitle } from './citationUtils.js';

/**
 * Inline clickable citation reference replacing raw [doc=… chunk=N] tags.
 * Renders nothing if the source cannot be resolved (never shows "?").
 * Always a <button> — never an <a href>, so clicks cannot leave the chat route.
 */
export function CitationRef({
  docName,
  chunkIndex,
  sources = [],
  indexHint = 0,
  source: sourceProp,
  onActivate,
}) {
  const source = sourceProp
    || findSourceForCitation(sources, docName, chunkIndex);
  if (!source) {
    return null;
  }

  const title = sourceDisplayTitle(source, indexHint);
  const n = sources.indexOf(source) >= 0
    ? sources.indexOf(source) + 1
    : (indexHint + 1);
  const tip = source.text
    ? `${title} · chunk ${source.chunk ?? chunkIndex}\n${source.text.slice(0, 160)}${source.text.length > 160 ? '…' : ''}`
    : `${title} · chunk ${source.chunk ?? chunkIndex}`;

  return (
    <button
      type="button"
      title={tip}
      aria-label={`Source: ${title}, chunk ${source.chunk ?? chunkIndex}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onActivate?.(source, n - 1);
      }}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 3,
        margin: '0 2px',
        padding: '1px 6px',
        borderRadius: 999,
        border: '1px solid #A5F3FC',
        background: '#ECFEFF',
        color: '#0E7490',
        fontSize: 10,
        fontWeight: 700,
        fontFamily: 'inherit',
        lineHeight: 1.4,
        cursor: 'pointer',
        verticalAlign: 'super',
        maxWidth: 160,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      }}
    >
      <span style={{ opacity: 0.75 }}>{n}</span>
      <span style={{
        fontWeight: 600,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      }}>
        {title}
      </span>
    </button>
  );
}
