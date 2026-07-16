/**
 * RAG citation helpers.
 * Backend cite format (prompts.py / evidence pack): [doc=FILENAME chunk=N]
 * SSE sources: { doc, title, filename, document_id?, chunk, text, words, score }
 */

/**
 * Confirmed from live LLM output (not assumed):
 *   [doc=International Finance TD4 - PPP (3).pptx chunk=0]
 *   [doc=International Finance TD4 - PPP (3).pptx chunk=0,1]
 * Filename may contain spaces; chunk may be a single int or comma-separated list.
 */
export const CITATION_TAG_RE = /\[doc=(.+?)\s+chunk=(\d+(?:\s*,\s*\d+)*)\]/g;
export const CITE_HREF_PREFIX = 'kapsul-cite://';

/** Human-readable label from a SSE source object (never invent titles). */
export function sourceDisplayTitle(source, index = 0) {
  if (!source || typeof source !== 'object') {
    return `Source ${index + 1}`;
  }
  const title = (
    source.title
    || source.doc
    || source.filename
    || source.source
    || ''
  ).trim();
  return title || `Source ${index + 1}`;
}

/** Find SSE source matching a [doc=… chunk=N] tag. */
export function findSourceForCitation(sources, docName, chunkIndex) {
  if (!sources?.length) return null;
  const chunk = Number(chunkIndex);
  const name = String(docName || '').trim();
  const exact = sources.find(
    (s) => String(s.doc || '').trim() === name && Number(s.chunk) === chunk,
  );
  if (exact) return exact;
  return sources.find((s) => String(s.doc || '').trim() === name) || null;
}

/**
 * Rewrite raw [doc=FILENAME chunk=N] tags into markdown links so react-markdown
 * keeps each citation as a single <a> node (brackets are otherwise ambiguous).
 */
export function rewriteCitationTagsToLinks(content, sources = []) {
  if (typeof content !== 'string' || !content.includes('[doc=')) {
    return content || '';
  }
  const re = new RegExp(CITATION_TAG_RE.source, 'g');
  return content.replace(re, (_match, docName, chunkList) => {
    const primaryChunk = String(chunkList).split(',')[0].trim();
    const source = findSourceForCitation(sources, docName.trim(), primaryChunk);
    const idx = source ? sources.indexOf(source) + 1 : '?';
    const href = `${CITE_HREF_PREFIX}${encodeURIComponent(docName.trim())}/${primaryChunk}`;
    // Link text is a compact marker; CitationRef renders the real title.
    return `[${idx}](${href})`;
  });
}

/** Parse kapsul-cite://doc/chunk hrefs produced by rewriteCitationTagsToLinks. */
export function parseCiteHref(href) {
  if (typeof href !== 'string' || !href.startsWith(CITE_HREF_PREFIX)) {
    return null;
  }
  const rest = href.slice(CITE_HREF_PREFIX.length);
  const slash = rest.lastIndexOf('/');
  if (slash < 0) return null;
  try {
    return {
      docName: decodeURIComponent(rest.slice(0, slash)),
      chunkIndex: rest.slice(slash + 1),
    };
  } catch {
    return null;
  }
}

/**
 * Split a text node into React children, replacing leftover [doc=… chunk=N] tags.
 * Fallback when preprocessing missed a tag (e.g. mid-stream partial tokens).
 */
export function splitTextWithCitations(text, renderCite) {
  if (typeof text !== 'string' || !text.includes('[doc=')) {
    return text;
  }
  const parts = [];
  let lastIndex = 0;
  const re = new RegExp(CITATION_TAG_RE.source, 'g');
  let match;
  let key = 0;
  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const docName = match[1].trim();
    const primaryChunk = String(match[2]).split(',')[0].trim();
    parts.push(renderCite(docName, primaryChunk, `cite-${key++}`));
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts.length === 1 ? parts[0] : parts;
}

/** Recursively walk ReactMarkdown children and replace leftover citation tags. */
export function mapChildrenWithCitations(children, renderCite) {
  if (children == null || children === false) return children;
  if (typeof children === 'string') {
    return splitTextWithCitations(children, renderCite);
  }
  if (Array.isArray(children)) {
    return children.map((child, i) => {
      if (typeof child === 'string') {
        return splitTextWithCitations(child, (doc, chunk, key) => renderCite(doc, chunk, `${key}-${i}`));
      }
      return child;
    });
  }
  return children;
}
