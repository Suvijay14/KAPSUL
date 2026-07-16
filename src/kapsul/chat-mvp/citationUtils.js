/**
 * RAG citation helpers.
 * Backend cite format (prompts.py / evidence pack): [doc=FILENAME chunk=N]
 * SSE sources: { doc, title, filename, document_id?, chunk, text, words, score }
 *
 * Inline markers use opaque placeholders ｢CITE:N｣ (not markdown links) so
 * filenames with parentheses never break the parser and clicks never navigate.
 */

/**
 * Confirmed from live LLM output (not assumed):
 *   [doc=International Finance TD4 - PPP (3).pptx chunk=0]
 *   [doc=International Finance TD4 - PPP (3).pptx chunk=0,1]
 * Filename may contain spaces; chunk may be a single int or comma-separated list.
 */
export const CITATION_TAG_RE = /\[doc=(.+?)\s+chunk=(\d+(?:\s*,\s*\d+)*)\]/g;

/** Opaque placeholder written into markdown text — never an <a href>. */
export const CITE_PLACEHOLDER_RE = /｢CITE:(\d+)｣/g;
export const CITE_PLACEHOLDER_PREFIX = '｢CITE:';
export const CITE_PLACEHOLDER_SUFFIX = '｣';

/** @deprecated kept so old kapsul-cite:// links are recognized and neutralized */
export const CITE_HREF_PREFIX = 'kapsul-cite://';

function normalizeDocKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\.[a-z0-9]{1,5}$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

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

/** Find SSE source matching a [doc=… chunk=N] tag (exact, then fuzzy). */
export function findSourceForCitation(sources, docName, chunkIndex) {
  if (!sources?.length) return null;
  const chunk = Number(chunkIndex);
  const name = String(docName || '').trim();
  if (!name) return null;

  const exact = sources.find(
    (s) => String(s.doc || '').trim() === name && Number(s.chunk) === chunk,
  );
  if (exact) return exact;

  const exactDoc = sources.find((s) => String(s.doc || '').trim() === name);
  if (exactDoc) return exactDoc;

  const key = normalizeDocKey(name);
  if (!key) return null;

  const fuzzyChunk = sources.find(
    (s) => normalizeDocKey(s.doc) === key && Number(s.chunk) === chunk,
  );
  if (fuzzyChunk) return fuzzyChunk;

  const fuzzyDoc = sources.find((s) => normalizeDocKey(s.doc) === key);
  if (fuzzyDoc) return fuzzyDoc;

  // Basename / title soft match (LLM sometimes drops extension or uses display name)
  const soft = sources.find((s) => {
    const candidates = [s.doc, s.filename, s.title]
      .map(normalizeDocKey)
      .filter(Boolean);
    return candidates.some((c) => c === key || c.includes(key) || key.includes(c));
  });
  return soft || null;
}

export function citePlaceholder(index) {
  return `${CITE_PLACEHOLDER_PREFIX}${index}${CITE_PLACEHOLDER_SUFFIX}`;
}

/**
 * Rewrite raw [doc=FILENAME chunk=N] tags into opaque ｢CITE:N｣ placeholders.
 * Unresolvable tags are stripped (no "?" marker, no dead link).
 */
export function rewriteCitationTagsToLinks(content, sources = []) {
  if (typeof content !== 'string' || !content.includes('[doc=')) {
    return content || '';
  }
  const re = new RegExp(CITATION_TAG_RE.source, 'g');
  return content.replace(re, (_match, docName, chunkList) => {
    const primaryChunk = String(chunkList).split(',')[0].trim();
    const source = findSourceForCitation(sources, docName.trim(), primaryChunk);
    if (!source) {
      // Missing/unmatched metadata — show plain prose, not a dead "?"
      return '';
    }
    const idx = sources.indexOf(source);
    if (idx < 0) return '';
    return citePlaceholder(idx);
  });
}

/** @deprecated — legacy kapsul-cite:// / #kapsul-cite-N parsers (neutralize only). */
export function parseCiteHref(href) {
  if (typeof href !== 'string') return null;
  if (href.startsWith(CITE_HREF_PREFIX)) {
    const rest = href.slice(CITE_HREF_PREFIX.length);
    const slash = rest.lastIndexOf('/');
    if (slash < 0) return { legacy: true };
    try {
      return {
        legacy: true,
        docName: decodeURIComponent(rest.slice(0, slash)),
        chunkIndex: rest.slice(slash + 1).replace(/[^\d].*$/, ''),
      };
    } catch {
      return { legacy: true };
    }
  }
  const hash = href.match(/^#kapsul-cite-(\d+)$/);
  if (hash) return { sourceIndex: Number(hash[1]), legacy: true };
  return null;
}

/**
 * Split a text node into React children, replacing ｢CITE:N｣ and leftover [doc=…] tags.
 */
export function splitTextWithCitations(text, renderCite, sources = [], renderCiteByIndex) {
  if (typeof text !== 'string') return text;

  const hasPlaceholder = text.includes(CITE_PLACEHOLDER_PREFIX);
  const hasRawTag = text.includes('[doc=');
  if (!hasPlaceholder && !hasRawTag) return text;

  const parts = [];
  let lastIndex = 0;
  let key = 0;

  const combined = /｢CITE:(\d+)｣|\[doc=(.+?)\s+chunk=(\d+(?:\s*,\s*\d+)*)\]/g;
  let match;
  while ((match = combined.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    if (match[1] != null) {
      const idx = Number(match[1]);
      if (renderCiteByIndex) {
        const node = renderCiteByIndex(idx, `cite-ph-${key++}`);
        if (node != null) parts.push(node);
      } else if (sources[idx]) {
        const node = renderCite(sources[idx].doc, sources[idx].chunk, `cite-ph-${key++}`);
        if (node != null) parts.push(node);
      }
    } else {
      const docName = match[2].trim();
      const primaryChunk = String(match[3]).split(',')[0].trim();
      const source = findSourceForCitation(sources, docName, primaryChunk);
      if (source) {
        const node = renderCite(docName, primaryChunk, `cite-raw-${key++}`);
        if (node != null) parts.push(node);
      }
    }
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts.length === 1 ? parts[0] : parts;
}

/** Recursively walk ReactMarkdown children and replace citation markers. */
export function mapChildrenWithCitations(children, renderCite, sources = [], renderCiteByIndex) {
  if (children == null || children === false) return children;
  if (typeof children === 'string') {
    return splitTextWithCitations(children, renderCite, sources, renderCiteByIndex);
  }
  if (Array.isArray(children)) {
    return children.map((child, i) => {
      if (typeof child === 'string') {
        return splitTextWithCitations(
          child,
          (doc, chunk, key) => renderCite(doc, chunk, `${key}-${i}`),
          sources,
          renderCiteByIndex
            ? (idx, key) => renderCiteByIndex(idx, `${key}-${i}`)
            : undefined,
        );
      }
      return child;
    });
  }
  return children;
}

/** True when an <a href> is a (legacy) citation URL that must never navigate. */
export function isCitationHref(href) {
  if (typeof href !== 'string') return false;
  return (
    href.startsWith(CITE_HREF_PREFIX)
    || href.startsWith('kapsul-cite:')
    || /^#kapsul-cite-\d+$/.test(href)
  );
}
