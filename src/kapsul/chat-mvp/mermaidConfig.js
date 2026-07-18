import mermaid from 'mermaid';

let initialized = false;

/** Shared Kapsul Mermaid theme — ported from CampaignPage.jsx */
export const KAPSUL_MERMAID_INIT = {
  startOnLoad: false,
  theme: 'base',
  securityLevel: 'strict',
  themeVariables: {
    primaryColor: '#EFF6FF',
    primaryTextColor: '#1E293B',
    primaryBorderColor: '#2563EB',
    lineColor: '#94A3B8',
    secondaryColor: '#F8FAFC',
    tertiaryColor: '#F1F5F9',
    fontFamily: 'DM Sans, Inter, sans-serif',
    fontSize: '13px',
    nodeBorder: '1.5px',
    clusterBkg: '#F8FAFC',
    edgeLabelBackground: '#fff',
    mindmapPadding: '10px',
  },
  flowchart: {
    curve: 'basis',
    padding: 16,
    nodeSpacing: 40,
    rankSpacing: 40,
    useMaxWidth: true,
  },
  mindmap: {
    padding: 16,
    useMaxWidth: true,
  },
  pie: {
    useMaxWidth: true,
  },
};

export const FALLBACK_MERMAID_SRC = `flowchart TD
  A[Concept principal] --> B[Point clé 1]
  A --> C[Point clé 2]
  B --> D[Détail]
  C --> E[Détail]`;

/** Strip dangerous markup before Mermaid parse (strict mode backup). */
export function sanitizeMermaidSource(src) {
  if (!src) return '';
  return String(src)
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/\bon\w+\s*=/gi, 'data-removed=')
    .replace(/javascript:/gi, '');
}

export function initMermaid() {
  if (initialized) return mermaid;
  mermaid.initialize(KAPSUL_MERMAID_INIT);
  initialized = true;
  return mermaid;
}

/** Reset init state — for unit tests only. */
export function resetMermaidInitForTests() {
  initialized = false;
}

/**
 * Render Mermaid source to SVG.
 * @returns {{ svg: string, usedFallback: boolean, error: string|null }}
 */
export async function renderMermaidSvg(code, { allowFallback = true } = {}) {
  const cleaned = sanitizeMermaidSource(code);
  if (!cleaned.trim()) {
    return { svg: '', usedFallback: false, error: 'empty' };
  }

  const m = initMermaid();
  const id = `kapsul-mmd-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  try {
    const { svg } = await m.render(id, cleaned);
    return { svg, usedFallback: false, error: null };
  } catch (renderErr) {
    if (!allowFallback) {
      return { svg: '', usedFallback: false, error: renderErr?.message || 'render failed' };
    }
    try {
      const fbId = `${id}-fallback`;
      const { svg } = await m.render(fbId, FALLBACK_MERMAID_SRC);
      return {
        svg,
        usedFallback: true,
        error: renderErr?.message || 'render failed',
      };
    } catch {
      return {
        svg: '',
        usedFallback: false,
        error: renderErr?.message || 'render failed',
      };
    }
  }
}
