import React from 'react';
import ReactMarkdown from 'react-markdown';
import {
  MARKDOWN_MATH_REMARK_PLUGINS,
  MARKDOWN_MATH_REHYPE_PLUGINS,
} from './markdownMath.js';
import {
  TemplateSocratic, SocraticThinking, TemplatePractice, TemplateVerify, TemplateRevision,
} from './ChatTemplates.jsx';
import { CitationRef } from './CitationRef.jsx';
import {
  isCitationHref,
  mapChildrenWithCitations,
  parseCiteHref,
  rewriteCitationTagsToLinks,
  sourceDisplayTitle,
} from './citationUtils.js';

const MODE_COLORS = {
  explication: '#2563EB',
  socratique: '#7C3AED',
  entrainement: '#F97316',
  verification: '#22C55E',
  revision: '#6D28D9',
};

const MODE_LABELS = {
  explication:  { bg: '#EFF6FF', text: '#2563EB', label: 'Explication' },
  socratique:   { bg: '#F5F3FF', text: '#7C3AED', label: 'Socratique' },
  entrainement: { bg: '#FFF7ED', text: '#F97316', label: 'Entraînement' },
  verification: { bg: '#F0FDF4', text: '#22C55E', label: 'Vérification' },
  revision:     { bg: '#FAF5FF', text: '#6D28D9', label: 'Révision' },
};

const SECTION_PATTERNS = [
  { key: 'resume',      re: /^##\s*(RÉSUMÉ|RESUME|RÉPONSE COURTE|RÉPONSE)\s*$/im,               color: '#2563EB', bg: '#EFF6FF', label: 'RÉSUMÉ' },
  { key: 'explication', re: /^##\s*(EXPLICATION(?: ÉTAPE PAR ÉTAPE)?)\s*$/im,                    color: '#0EA5E9', bg: 'transparent', label: 'EXPLICATION ÉTAPE PAR ÉTAPE' },
  { key: 'exemple',     re: /^##\s*(EXEMPLE(?: DU COURS)?)\s*$/im,                               color: '#F97316', bg: '#FFF7ED', label: 'EXEMPLE' },
  { key: 'minicheck',   re: /^##\s*(MINI[- ]CHECK|VÉRIFICATION|MINI-VÉRIFICATION)\s*$/im,        color: '#22C55E', bg: '#F0FDF4', label: 'MINI-CHECK' },
  { key: 'sources',     re: /^##\s*(SOURCES(?: UTILISÉES)?)\s*$/im,                              color: '#94A3B8', bg: 'transparent', label: 'SOURCES' },
  { key: 'suivant',     re: /^##\s*(EXERCICE SUIVANT|SUITE|PROCHAIN[EE]?S? ÉTAPES?)\s*$/im,     color: '#7C3AED', bg: '#F5F3FF', label: 'EXERCICE SUIVANT' },
];

function parseKapsulSections(text) {
  if (!text) return null;
  const parts = text.split(/(?=^##\s)/m);
  if (parts.length <= 1) return null;

  const sections = [];
  parts.forEach((part) => {
    if (!part.trim()) return;
    let matched = false;
    for (const pat of SECTION_PATTERNS) {
      const m = part.match(pat.re);
      if (m) {
        const body = part.replace(pat.re, '').trim();
        sections.push({ ...pat, content: body });
        matched = true;
        break;
      }
    }
    if (!matched) {
      const body = part.replace(/^##\s*[^\n]*\n?/, '').trim() || part.trim();
      sections.push({ key: 'intro', color: '#1E293B', bg: 'transparent', label: null, content: body });
    }
  });

  return sections.length > 0 ? sections : null;
}

// Shared ReactMarkdown component map for inline prose
const MD_COMPONENTS = {
  p:          ({ children }) => <p style={{ margin: '0 0 8px', lineHeight: 1.65, color: '#334155' }}>{children}</p>,
  strong:     ({ children }) => <strong style={{ fontWeight: 600, color: '#0F172A' }}>{children}</strong>,
  em:         ({ children }) => <em style={{ fontStyle: 'italic', color: '#475569' }}>{children}</em>,
  ul:         ({ children }) => <ul style={{ paddingLeft: 20, margin: '6px 0 8px' }}>{children}</ul>,
  ol:         ({ children }) => <ol style={{ paddingLeft: 20, margin: '6px 0 8px' }}>{children}</ol>,
  li:         ({ children }) => <li style={{ marginBottom: 4, lineHeight: 1.55, color: '#334155' }}>{children}</li>,
  h1:         ({ children }) => <h3 style={{ fontSize: 16, fontWeight: 700, margin: '14px 0 6px', color: '#0F172A' }}>{children}</h3>,
  h2:         ({ children }) => <h3 style={{ fontSize: 15, fontWeight: 700, margin: '12px 0 5px', color: '#0F172A' }}>{children}</h3>,
  h3:         ({ children }) => <h4 style={{ fontSize: 14, fontWeight: 600, margin: '10px 0 4px', color: '#0F172A' }}>{children}</h4>,
  blockquote: ({ children }) => <blockquote style={{ borderLeft: '3px solid #E2E8F0', paddingLeft: 12, margin: '8px 0', color: '#64748B' }}>{children}</blockquote>,
  pre:        ({ children }) => <pre style={{ background: '#F1F5F9', padding: 12, borderRadius: 8, overflowX: 'auto', fontSize: 13, margin: '8px 0' }}>{children}</pre>,
  code:       ({ children, className }) => {
    const isBlock = /language-/.test(className || '');
    return isBlock
      ? <code style={{ fontFamily: 'ui-monospace,monospace', color: '#334155' }}>{children}</code>
      : <code style={{ background: '#F1F5F9', padding: '1px 5px', borderRadius: 4, fontSize: '0.9em', fontFamily: 'ui-monospace,monospace', color: '#2563EB' }}>{children}</code>;
  },
  table: ({ children }) => (
    <div style={{ overflowX: 'auto', margin: '12px 0' }}>
      <table style={{
        width: '100%', borderCollapse: 'collapse',
        fontSize: 13, lineHeight: 1.5,
      }}>{children}</table>
    </div>
  ),
  thead: ({ children }) => (
    <thead style={{ background: '#F8FAFC' }}>{children}</thead>
  ),
  tbody: ({ children }) => <tbody>{children}</tbody>,
  tr: ({ children }) => (
    <tr style={{ borderBottom: '1px solid #E2E8F0' }}>{children}</tr>
  ),
  th: ({ children }) => (
    <th style={{
      padding: '8px 12px', textAlign: 'left',
      fontWeight: 600, color: '#0F172A', fontSize: 12,
      textTransform: 'uppercase', letterSpacing: '0.04em',
      borderBottom: '2px solid #E2E8F0', whiteSpace: 'nowrap',
    }}>{children}</th>
  ),
  td: ({ children }) => (
    <td style={{
      padding: '8px 12px', color: '#334155',
      borderRight: '1px solid #F1F5F9', verticalAlign: 'top',
    }}>{children}</td>
  ),
};

const KAPSUL_CARD_STYLE = {
  background: '#FFFFFF',
  border: '1px solid #E5E7EB',
  boxShadow: '0 4px 14px rgba(15, 23, 42, 0.06)',
  borderRadius: 16,
};

function TypingDots({ color }) {
  return (
    <span style={{ display: 'inline-flex', gap: 5, marginLeft: 4, verticalAlign: 'middle' }}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="kapsul-mvp-typing-dot"
          style={{ width: 7, height: 7, borderRadius: '50%', background: color, display: 'inline-block' }}
        />
      ))}
    </span>
  );
}

function highestSourceScore(sources) {
  if (!sources?.length) return null;
  return sources.reduce((max, s) => {
    if (s.score == null) return max;
    return max == null ? s.score : Math.max(max, s.score);
  }, null);
}

function CitationBlock({ sources, isV2, onOpenSource }) {
  const [expanded, setExpanded] = React.useState(null);
  const toggle = (i) => {
    setExpanded(expanded === i ? null : i);
    if (expanded !== i && sources[i]) onOpenSource?.(sources[i]);
  };

  const pillBase = {
    display: 'inline-flex', alignItems: 'center', gap: 4,
    padding: '3px 10px', borderRadius: 999, fontSize: 11, fontWeight: 600,
    cursor: 'pointer', border: '1px solid transparent', transition: 'all 0.15s',
    fontFamily: 'inherit', whiteSpace: 'nowrap', maxWidth: 280,
    overflow: 'hidden', textOverflow: 'ellipsis',
  };

  const getScore = (score) => {
    if (!score) return null;
    if (score >= 0.85) return { label: 'Strong match', color: '#16A34A' };
    if (score >= 0.70) return { label: 'Good match', color: '#2563EB' };
    return { label: 'Partial match', color: '#F97316' };
  };

  return (
    <div style={{ marginTop: 12, paddingTop: 10, borderTop: `1px solid ${isV2 ? 'rgba(255,255,255,0.08)' : '#E2E8F0'}` }}>
      <div style={{ fontSize: 10, color: isV2 ? '#6B7280' : '#94A3B8', marginBottom: 6, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        Sources used to answer
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {sources.map((s, i) => {
          const isActive = expanded === i;
          const label = sourceDisplayTitle(s, i);
          return (
            <button
              key={`${s.doc}-${s.chunk}-${i}`}
              type="button"
              onClick={() => toggle(i)}
              title={`${label} · chunk ${s.chunk}`}
              style={{
                ...pillBase,
                background: isActive ? (isV2 ? 'rgba(124,58,237,0.25)' : '#DBEAFE') : (isV2 ? 'rgba(124,58,237,0.12)' : '#EFF6FF'),
                color: isV2 ? '#A78BFA' : '#2563EB',
                borderColor: isActive ? (isV2 ? '#7C3AED' : '#2563EB') : 'transparent',
              }}
            >
              <span style={{ fontSize: 12 }}>📄</span>
              {label} · chunk {s.chunk}
              {s.score != null && (
                <span style={{ fontSize: 9, padding: '1px 5px', borderRadius: 999, background: isV2 ? 'rgba(255,255,255,0.1)' : 'rgba(37,99,235,0.1)', marginLeft: 2 }}>
                  {Math.round(s.score * 100)}%
                </span>
              )}
            </button>
          );
        })}
      </div>
      {expanded !== null && sources[expanded] && (
        <div
          key={`cite-detail-${expanded}`}
          style={{ marginTop: 8, padding: '10px 12px', borderRadius: 6, background: isV2 ? 'rgba(0,0,0,0.3)' : '#F8FAFC', border: `1px solid ${isV2 ? 'rgba(124,58,237,0.3)' : '#BFDBFE'}` }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 10, color: isV2 ? '#A78BFA' : '#2563EB', fontWeight: 600 }}>
              {sourceDisplayTitle(sources[expanded], expanded)} · chunk {sources[expanded].chunk}
              {sources[expanded].words ? ` · ${sources[expanded].words} words` : ''}
            </span>
            {sources[expanded].score != null && (() => {
              const si = getScore(sources[expanded].score);
              return <span style={{ fontSize: 10, color: si.color, fontWeight: 600 }}>{si.label} ({Math.round(sources[expanded].score * 100)}% similarity)</span>;
            })()}
          </div>
          <div style={{ fontSize: 11, fontFamily: 'monospace', color: isV2 ? '#D1D5DB' : '#374151', lineHeight: 1.6, maxHeight: 120, overflowY: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
            {sources[expanded].text}
            {sources[expanded].text?.length >= 300 && <span style={{ color: isV2 ? '#6B7280' : '#94A3B8' }}> [...]</span>}
          </div>
        </div>
      )}
    </div>
  );
}

function MiniCheckMCQ({ content, onMasteryCheck }) {
  const [selected, setSelected] = React.useState(null);
  const [revealed, setRevealed] = React.useState(false);

  const lines = content.split('\n').map((l) => l.trim()).filter(Boolean);

  let question = '';
  const options = [];

  lines.forEach((line) => {
    const checkboxMatch = line.match(/^[-*•]?\s*\[\s*([✓xX✗\s]?)\s*\]\s*(.+)/);
    if (checkboxMatch) {
      const isCorrect = /[✓xX✗]/.test(checkboxMatch[1]) || checkboxMatch[2].includes('✓') || checkboxMatch[2].includes('(correct)');
      const text = checkboxMatch[2]
        .replace(/\(correct\)|\(bonne réponse\)|✓/gi, '')
        .replace(/^\*\*|\*\*$/g, '')
        .trim();
      options.push({ text, isCorrect });
      return;
    }

    const dashMatch = line.match(/^[-*•]\s*(.+)/);
    if (dashMatch) {
      const raw = dashMatch[1];
      const isCorrect = /✓|\(correct\)|\(bonne réponse\)/i.test(raw);
      const text = raw
        .replace(/✓|\(correct\)|\(bonne réponse\)/gi, '')
        .replace(/^\*\*|\*\*$/g, '')
        .trim();
      options.push({ text, isCorrect });
      return;
    }

    const letterMatch = line.match(/^[A-Da-d][.)]\s*(.+)/);
    if (letterMatch) {
      const raw = letterMatch[1];
      const isCorrect = /✓|\(correct\)|\(bonne réponse\)/i.test(raw);
      const text = raw
        .replace(/✓|\(correct\)|\(bonne réponse\)/gi, '')
        .replace(/^\*\*|\*\*$/g, '')
        .trim();
      options.push({ text, isCorrect });
      return;
    }

    if (options.length === 0) {
      const q = line.replace(/^\*\*|\*\*$/g, '').trim();
      if (q) question = question || q;
    }
  });

  const hasCorrectMarked = options.some((o) => o.isCorrect);

  if (!question && lines.length > 0) {
    question = lines[0].replace(/^\*\*|\*\*$/g, '').trim();
  }

  if (options.length === 0) {
    return (
      <div style={{ fontSize: 14, color: '#334155', lineHeight: 1.6 }}>
        {content}
      </div>
    );
  }

  return (
    <div>
      {question && (
        <p style={{
          fontWeight: 600, fontSize: 14, color: '#0F172A',
          margin: '0 0 12px', lineHeight: 1.5,
        }}
        >
          {question}
        </p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {options.map((opt, i) => {
          const isSelected = selected === i;
          const isCorrect = opt.isCorrect;

          let bg = '#FFFFFF';
          let border = '1px solid #E2E8F0';
          let textColor = '#334155';

          if (isSelected && !revealed) {
            bg = '#EFF6FF';
            border = '1px solid #2563EB';
            textColor = '#1E40AF';
          }
          if (revealed && isSelected && isCorrect) {
            bg = '#F0FDF4';
            border = '1px solid #22C55E';
            textColor = '#166534';
          }
          if (revealed && isSelected && !isCorrect) {
            bg = '#FEF2F2';
            border = '1px solid #EF4444';
            textColor = '#991B1B';
          }
          if (revealed && !isSelected && isCorrect) {
            bg = '#F0FDF4';
            border = '1px solid #22C55E';
            textColor = '#166534';
          }

          return (
            <button
              key={i}
              type="button"
              onClick={() => { if (!revealed) setSelected(i); }}
              style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '10px 16px', borderRadius: 10,
                cursor: revealed ? 'default' : 'pointer',
                background: bg, border,
                textAlign: 'left', fontFamily: 'inherit',
                fontSize: 14, color: textColor,
                transition: 'all 0.15s', width: '100%',
              }}
            >
              <span style={{
                width: 18, height: 18, borderRadius: '50%', flexShrink: 0,
                border: `2px solid ${isSelected ? '#2563EB' : '#CBD5E1'}`,
                background: isSelected ? '#2563EB' : 'white',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: 'all 0.15s',
              }}
              >
                {isSelected && (
                  <span style={{
                    width: 7, height: 7, borderRadius: '50%', background: 'white',
                  }}
                  />
                )}
              </span>
              <span style={{ flex: 1 }}>{opt.text}</span>
              {revealed && isCorrect && (
                <span style={{ fontSize: 15, color: '#22C55E', fontWeight: 700 }}>✓</span>
              )}
              {revealed && isSelected && !isCorrect && (
                <span style={{ fontSize: 15, color: '#EF4444', fontWeight: 700 }}>✗</span>
              )}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => {
          if (selected === null || revealed) return;
          setRevealed(true);
          const correct = options[selected]?.isCorrect ?? false;
          onMasteryCheck?.(correct, question);
        }}
        disabled={selected === null || revealed}
        style={{
          marginTop: 14,
          padding: '8px 18px',
          borderRadius: 8,
          fontSize: 13,
          fontWeight: 600,
          background: revealed
            ? (selected !== null && options[selected]?.isCorrect ? '#F0FDF4' : '#FEF2F2')
            : selected !== null ? '#22C55E' : '#F1F5F9',
          color: revealed
            ? (selected !== null && options[selected]?.isCorrect ? '#166534' : '#991B1B')
            : selected !== null ? 'white' : '#9CA3AF',
          border: 'none',
          cursor: selected !== null && !revealed ? 'pointer' : 'default',
          fontFamily: 'inherit',
          transition: 'all 0.2s',
        }}
      >
        {revealed
          ? (hasCorrectMarked
              ? (selected !== null && options[selected]?.isCorrect
                  ? '✓ Bonne réponse !'
                  : "✗ Ce n'est pas la bonne réponse")
              : 'Réponse enregistrée')
          : 'Vérifier ma réponse'}
      </button>
    </div>
  );
}

function buildMdComponentsWithCitations(sources, onOpenSource) {
  const activate = (source) => {
    if (!source) return;
    onOpenSource?.(source);
  };
  const renderCite = (docName, chunkIndex, key) => (
    <CitationRef
      key={key}
      docName={docName}
      chunkIndex={chunkIndex}
      sources={sources}
      onActivate={activate}
    />
  );
  const renderCiteByIndex = (idx, key) => {
    const source = sources?.[idx];
    if (!source) return null;
    return (
      <CitationRef
        key={key}
        source={source}
        sources={sources}
        indexHint={idx}
        onActivate={activate}
      />
    );
  };
  const withCites = (children) => (
    mapChildrenWithCitations(children, renderCite, sources, renderCiteByIndex)
  );

  return {
    ...MD_COMPONENTS,
    p: ({ children }) => <p style={{ margin: '0 0 8px', lineHeight: 1.65, color: '#334155' }}>{withCites(children)}</p>,
    strong: ({ children }) => <strong style={{ fontWeight: 600, color: '#0F172A' }}>{withCites(children)}</strong>,
    em: ({ children }) => <em style={{ fontStyle: 'italic', color: '#475569' }}>{withCites(children)}</em>,
    li: ({ children }) => <li style={{ marginBottom: 4, lineHeight: 1.55, color: '#334155' }}>{withCites(children)}</li>,
    h1: ({ children }) => <h3 style={{ fontSize: 16, fontWeight: 700, margin: '14px 0 6px', color: '#0F172A' }}>{withCites(children)}</h3>,
    h2: ({ children }) => <h3 style={{ fontSize: 15, fontWeight: 700, margin: '12px 0 5px', color: '#0F172A' }}>{withCites(children)}</h3>,
    h3: ({ children }) => <h4 style={{ fontSize: 14, fontWeight: 600, margin: '10px 0 4px', color: '#0F172A' }}>{withCites(children)}</h4>,
    td: ({ children }) => (
      <td style={{
        padding: '8px 12px', color: '#334155',
        borderRight: '1px solid #F1F5F9', verticalAlign: 'top',
      }}>{withCites(children)}</td>
    ),
    a: ({ href, children }) => {
      if (isCitationHref(href)) {
        const cite = parseCiteHref(href);
        if (cite?.sourceIndex != null && sources?.[cite.sourceIndex]) {
          return renderCiteByIndex(cite.sourceIndex, `legacy-${cite.sourceIndex}`);
        }
        if (cite?.docName) {
          return (
            <CitationRef
              docName={cite.docName}
              chunkIndex={cite.chunkIndex}
              sources={sources}
              onActivate={activate}
            />
          );
        }
        return <span>{children}</span>;
      }
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: '#2563EB' }}>
          {children}
        </a>
      );
    },
  };
}

function AssistantBody({ content, streaming, textColor, onConceptMastery, sources, onOpenSource }) {
  if (streaming && !content) {
    return (
      <div className="kapsul-mvp-md" style={{ minHeight: '1.5em' }}>
        <TypingDots color={textColor} />
      </div>
    );
  }
  if (!content) {
    return (
      <div className="kapsul-mvp-md">
        <span style={{ fontStyle: 'italic', opacity: 0.7 }}>(No response text)</span>
      </div>
    );
  }

  // ROOT CAUSE FIX: Never parse sections while streaming.
  //
  // parseKapsulSections() returns null when content has no "##" headers, then
  // returns an array once headers appear mid-stream. This structural change
  // (null → array) flips the rendered tree from a plain-ReactMarkdown branch to
  // a multi-section branch. React must then reconcile a completely different set
  // of sibling DOM nodes while the cursor <span> is still alive as the next
  // sibling. React calls insertBefore(parent, cursor, referenceNode) but
  // referenceNode has already been removed during the structural reconciliation →
  // "The object can not be found here / insertBefore: node is not a child".
  //
  // Keeping the plain-ReactMarkdown branch for the entire streaming lifetime
  // means the DOM tree structure never changes while the cursor sibling is live.
  const sections = streaming ? null : parseKapsulSections(content);
  const mdComponents = buildMdComponentsWithCitations(sources, onOpenSource);
  const displayContent = rewriteCitationTagsToLinks(content, sources);

  return (
    <div className="kapsul-mvp-md">
      {/* Stable outer wrapper ensures the cursor span always has exactly one
          preceding sibling, regardless of what sections renders internally. */}
      <div>
        {sections ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {sections.map((section, i) => (
              <div key={i}>
                {section.label && (
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    fontSize: 10, fontWeight: 700, letterSpacing: '0.09em',
                    color: section.color, marginBottom: 5, textTransform: 'uppercase',
                  }}>
                    <span style={{
                      width: 14, height: 14, borderRadius: 3,
                      background: section.color + '20',
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 8,
                    }}>✦</span>
                    {section.label}
                  </div>
                )}
                <div style={{
                  background: section.bg || 'transparent',
                  borderLeft: (section.key !== 'intro' && section.key !== 'sources') ? `3px solid ${section.color}` : 'none',
                  borderRadius: section.key !== 'intro' ? '0 8px 8px 0' : 0,
                  padding: section.key !== 'intro' ? '10px 14px' : '0',
                  fontSize: 14, lineHeight: 1.65,
                }}>
                  {section.key === 'minicheck'
                    ? (
                      <MiniCheckMCQ
                        content={section.content}
                        onMasteryCheck={(correct, q) => onConceptMastery?.(q, correct)}
                      />
                    )
                    : (
                      <ReactMarkdown remarkPlugins={MARKDOWN_MATH_REMARK_PLUGINS} rehypePlugins={MARKDOWN_MATH_REHYPE_PLUGINS} components={mdComponents}>
                        {rewriteCitationTagsToLinks(section.content, sources)}
                      </ReactMarkdown>
                    )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 14, lineHeight: 1.65 }}>
            <ReactMarkdown remarkPlugins={MARKDOWN_MATH_REMARK_PLUGINS} rehypePlugins={MARKDOWN_MATH_REHYPE_PLUGINS} components={mdComponents}>{displayContent}</ReactMarkdown>
            {streaming && (
              <span
                style={{
                  display: 'inline-block',
                  width: '2px',
                  height: '1em',
                  background: '#2563EB',
                  marginLeft: '2px',
                  verticalAlign: 'text-bottom',
                }}
                aria-hidden="true"
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function ChatMessage({
  k, isV2, msg, streaming, lang = 'fr', onAddToDoc, onSocraticAnswer, onConceptMastery, onOpenSource, isLatest,
}) {
  if (msg.role === 'assistant' && msg.socraticThinking) {
    return (
      <div style={{ marginBottom: 16 }}>
        <SocraticThinking key={msg.id} label={msg.thinkingLabel} />
      </div>
    );
  }

  if (msg.role === 'assistant' && msg.socraticData) {
    return (
      <div style={{ marginBottom: 16 }}>
        <TemplateSocratic
          key={msg.id}
          data={msg.socraticData}
          onAnswer={onSocraticAnswer}
          isLatest={isLatest}
        />
      </div>
    );
  }

  if (msg.role === 'assistant' && msg.practiceData) {
    return (
      <div style={{ marginBottom: 16 }}>
        <TemplatePractice key={msg.id} data={msg.practiceData} />
      </div>
    );
  }

  if (msg.role === 'assistant' && msg.verifyData) {
    return (
      <div style={{ marginBottom: 16 }}>
        <TemplateVerify key={msg.id} data={msg.verifyData} />
      </div>
    );
  }

  if (msg.role === 'assistant' && msg.revisionData) {
    return (
      <div style={{ marginBottom: 16 }}>
        <TemplateRevision key={msg.id} data={msg.revisionData} />
      </div>
    );
  }

  const user = msg.role === 'user';
  const fr = lang === 'fr';
  const showCitations = !streaming && msg.role === 'assistant' && msg.sources?.length > 0;
  const maxScore = highestSourceScore(msg.sources);
  const modeStyle = msg.mode ? MODE_LABELS[msg.mode] : null;

  const assistantBubbleStyle = user
    ? {
        padding: '12px 16px',
        background: k.primary, color: '#fff',
        borderRadius: isV2 ? 4 : 14, borderTopLeftRadius: isV2 ? 4 : 14,
        fontSize: 14, lineHeight: 1.55, border: 'none',
      }
    : {
        padding: '12px 16px',
        ...(isV2
          ? { background: k.surfaceAlt, color: k.text, borderRadius: 4, borderTopLeftRadius: 4, border: `1px solid ${k.border}` }
          : { ...KAPSUL_CARD_STYLE, ...(msg.mode && MODE_COLORS[msg.mode] ? { border: `1px solid ${MODE_COLORS[msg.mode]}` } : {}), color: k.text, borderTopLeftRadius: 4 }),
        fontSize: 15, lineHeight: 1.55,
      };

  return (
    <div
      className={!user ? 'kapsul-assistant-msg' : undefined}
      style={{ display: 'flex', justifyContent: user ? 'flex-end' : 'flex-start', marginBottom: 16, alignItems: 'flex-start' }}
    >
      {!user && (
        <div style={{
          width: 32, height: 32, marginRight: 10, flexShrink: 0,
          borderRadius: isV2 ? 6 : '50%',
          background: 'linear-gradient(135deg, #7C3AED, #06B6D4)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontWeight: 700, fontSize: 13,
        }}>K</div>
      )}
      <div style={{ maxWidth: user ? '75%' : '85%' }}>
        <div style={assistantBubbleStyle}>
          {msg.role === 'assistant' && msg.content && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8,
              paddingBottom: 8, borderBottom: '1px solid #F1F5F9',
              fontSize: 11, color: '#94A3B8', fontWeight: 500,
            }}>
              {modeStyle && (
                <span style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px',
                  borderRadius: 9999, fontSize: 10, fontWeight: 700,
                  background: modeStyle.bg, color: modeStyle.text, marginRight: 2,
                }}>
                  {modeStyle.label}
                </span>
              )}
              <span style={{ color: '#22C55E', fontWeight: 600 }}>
                Confiance {maxScore != null ? `${Math.round(maxScore * 100)}%` : '—'}
              </span>
              <span>·</span>
              <span>Couverture {msg.sources?.length > 0 ? `${msg.sources.length}/5` : '—'}</span>
              <span>·</span>
              <span>L3</span>
              <span>·</span>
              <span>{Math.max(1, Math.ceil(msg.content.split(' ').length / 200))} min</span>
            </div>
          )}
          {user ? (
            msg.content
          ) : (
            <AssistantBody
              content={msg.content}
              streaming={streaming}
              textColor={k.textMuted}
              onConceptMastery={onConceptMastery}
              sources={msg.sources}
              onOpenSource={onOpenSource}
            />
          )}
          {showCitations && (
            <CitationBlock sources={msg.sources} isV2={isV2} onOpenSource={onOpenSource} />
          )}
          {msg.role === 'assistant' && msg.content && !streaming && (
            <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
              {[
                { label: 'Ajouter au document', color: '#2563EB', bg: '#EFF6FF', action: onAddToDoc },
                { label: 'Créer flashcard',     color: '#6D28D9', bg: '#F5F3FF', action: null },
                { label: 'Me tester',           color: '#22C55E', bg: '#F0FDF4', action: null },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={() => btn.action?.()}
                  style={{
                    fontSize: 11, fontWeight: 600, padding: '4px 12px', borderRadius: 999,
                    border: `1px solid ${btn.color}30`, background: btn.bg, color: btn.color,
                    cursor: 'pointer', fontFamily: 'inherit', transition: 'opacity 0.15s',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.opacity = '0.75'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.opacity = '1'; }}
                >{btn.label}</button>
              ))}
            </div>
          )}
          {msg.role === 'assistant' && msg.content?.includes('🃏 RECTO') && (
            <div style={{
              marginTop: 10, padding: '10px 14px', borderRadius: 8,
              background: isV2 ? 'rgba(109,40,217,0.1)' : '#F5F3FF',
              border: `1px solid ${isV2 ? 'rgba(109,40,217,0.3)' : '#DDD6FE'}`,
              fontSize: 12, color: isV2 ? '#C4B5FD' : '#6D28D9', fontWeight: 600,
            }}>
              🃏 {fr ? 'Mode Révision actif — répondez pour voir le verso' : 'Revision mode active — answer to reveal the back'}
            </div>
          )}
        </div>
        {!user && !streaming && (
          <div style={{ marginTop: 4, fontSize: 10, color: k.textFaint, fontFamily: '"JetBrains Mono", monospace', letterSpacing: '0.06em' }}>
            mistral-small
          </div>
        )}
      </div>
    </div>
  );
}

export function TypingIndicator({ k, isV2 }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
      <div style={{
        width: 32, height: 32, borderRadius: 6,
        background: 'linear-gradient(135deg, #7C3AED, #06B6D4)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: '#fff', fontWeight: 700, fontSize: 13,
      }}>K</div>
      <div style={{
        padding: '12px 16px',
        ...(isV2
          ? { background: k.surfaceAlt, border: `1px solid ${k.border}`, borderRadius: 4 }
          : { ...KAPSUL_CARD_STYLE }),
        display: 'flex', gap: 6,
      }}>
        <TypingDots color={k.textMuted} />
      </div>
    </div>
  );
}

export { parseKapsulSections, MiniCheckMCQ };
