import { useCallback, useEffect, useRef, useState } from 'react';
import { useVisualViewportInset } from '../useVisualViewportInset.js';
import ReactMarkdown from 'react-markdown';
import {
  MARKDOWN_MATH_REMARK_PLUGINS,
  MARKDOWN_MATH_REHYPE_PLUGINS,
} from './markdownMath.js';
import { KMark } from '../primitives.jsx';
import { KapsulIcons as Icons } from '../icons.jsx';
import { useKapsul } from '../shell.jsx';
import { STUDENT_MODES, getModeById, getModeSuggestions, getVisibleModeIds } from './studentChatModes.js';
import { normalizeModeRoute } from './structuredMessages.js';
import { resolveStructuredTemplate } from './structuredMessages.js';
import { addDocumentBlock } from './api.js';
import {
  ModePicker, AIResponse, Toast, TemplateSocratic, SocraticThinking,
  TemplatePractice, TemplateVerify, TemplateRevision,
} from './ChatTemplates.jsx';
import { parseKapsulSections, MiniCheckMCQ } from './ChatMessage.jsx';
import { StudentChatIcon } from './StudentChatIcon.jsx';
import { PostResponseActions } from './PostResponseActions.jsx';
import { MiniCheckQuiz } from './MiniCheckQuiz.jsx';
import { chatPersist } from './chatPersist.js';
import { CitationRef } from './CitationRef.jsx';
import {
  isCitationHref,
  mapChildrenWithCitations,
  parseCiteHref,
  rewriteCitationTagsToLinks,
  sourceDisplayTitle,
} from './citationUtils.js';
import { useHelperTips } from '../onboarding/HelperTipsContext.jsx';
import { useActiveModeRules } from './useActiveModeRules.js';

const DATA_SOURCES = [
  { id: 'entreprises', label: 'Entreprises FR', emoji: '🏢', group: 'french', color: '#003F7D' },
  { id: 'bodacc', label: 'BODACC', emoji: '📋', group: 'french', color: '#003F7D' },
  { id: 'worldbank', label: 'World Bank', emoji: '🌍', group: 'economic', color: '#2563EB' },
  { id: 'eurostat', label: 'Eurostat', emoji: '🇪🇺', group: 'economic', color: '#2563EB' },
  { id: 'oecd', label: 'OECD', emoji: '📊', group: 'economic', color: '#2563EB' },
];

function liveDataLabel(sourceId) {
  return DATA_SOURCES.find((s) => s.id === sourceId)?.label || sourceId;
}

/** Explain + Practice send enabled_sources; other structured modes do not. */
function isLiveDataModeActive(mode) {
  const route = normalizeModeRoute(mode);
  return route === 'explain' || route === 'practice';
}

function SourceToggle({ source, active, onToggle, disabled = false }) {
  return (
    <button
      type="button"
      onClick={() => !disabled && onToggle?.(source.id)}
      disabled={disabled}
      title={active ? `Désactiver ${source.label}` : `Activer ${source.label}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '3px 10px',
        borderRadius: 999,
        fontSize: 11,
        fontWeight: active ? 700 : 500,
        cursor: disabled ? 'not-allowed' : 'pointer',
        fontFamily: 'inherit',
        transition: 'all 0.15s',
        border: `1.5px solid ${active && !disabled ? source.color : '#E2E8F0'}`,
        background: disabled ? '#F8FAFC' : (active ? '#EFF6FF' : '#FFFFFF'),
        color: disabled ? '#CBD5E1' : (active ? source.color : '#64748B'),
        opacity: disabled ? 0.72 : 1,
      }}
    >
      <span style={{ fontSize: 12 }}>{source.emoji}</span>
      {source.label}
      {active && (
        <span style={{
          width: 6, height: 6, borderRadius: '50%',
          background: source.color, display: 'inline-block', marginLeft: 2,
        }} />
      )}
    </button>
  );
}

function AssistantAnswerCard({
  content, streaming, sources, externalSourcesUsed, modeObj, onAddDoc, onOpenSource, onConceptMastery, fr, t,
}) {
  const [activeSourceIdx, setActiveSourceIdx] = useState(null);

  const activateSource = useCallback((source, idx) => {
    if (!source) return; // never navigate when unresolved
    setActiveSourceIdx(idx);
    onOpenSource?.(source);
  }, [onOpenSource]);

  const renderCite = useCallback((docName, chunkIndex, key) => (
    <CitationRef
      key={key}
      docName={docName}
      chunkIndex={chunkIndex}
      sources={sources}
      onActivate={activateSource}
    />
  ), [sources, activateSource]);

  const renderCiteByIndex = useCallback((idx, key) => {
    const source = sources?.[idx];
    if (!source) return null;
    return (
      <CitationRef
        key={key}
        source={source}
        sources={sources}
        indexHint={idx}
        onActivate={activateSource}
      />
    );
  }, [sources, activateSource]);

  const withCites = useCallback((children) => (
    mapChildrenWithCitations(children, renderCite, sources, renderCiteByIndex)
  ), [renderCite, renderCiteByIndex, sources]);

  const mdComponents = {
    p:      ({ children }) => <p style={{ margin: '0 0 8px', lineHeight: 1.65 }}>{withCites(children)}</p>,
    strong: ({ children }) => <strong style={{ fontWeight: 600, color: '#0F172A' }}>{withCites(children)}</strong>,
    em:     ({ children }) => <em style={{ fontStyle: 'italic' }}>{withCites(children)}</em>,
    ul:     ({ children }) => <ul style={{ paddingLeft: 20, margin: '6px 0 8px' }}>{children}</ul>,
    ol:     ({ children }) => <ol style={{ paddingLeft: 20, margin: '6px 0 8px' }}>{children}</ol>,
    li:     ({ children }) => <li style={{ marginBottom: 3, lineHeight: 1.55 }}>{withCites(children)}</li>,
    h1:     ({ children }) => <h3 style={{ fontSize: 15, fontWeight: 700, margin: '12px 0 5px', color: '#111827' }}>{withCites(children)}</h3>,
    h2:     ({ children }) => <h3 style={{ fontSize: 14, fontWeight: 700, margin: '10px 0 4px', color: '#111827' }}>{withCites(children)}</h3>,
    h3:     ({ children }) => <h4 style={{ fontSize: 13, fontWeight: 600, margin: '8px 0 3px', color: '#111827' }}>{withCites(children)}</h4>,
    pre:    ({ children }) => <pre style={{ background: '#F1F5F9', padding: '10px 12px', borderRadius: 8, overflowX: 'auto', fontSize: 12, margin: '8px 0' }}>{children}</pre>,
    code:   ({ children, className }) => /language-/.test(className || '')
      ? <code style={{ fontFamily: 'ui-monospace,monospace' }}>{children}</code>
      : <code style={{ background: '#F1F5F9', padding: '1px 5px', borderRadius: 4, fontSize: '0.9em', fontFamily: 'ui-monospace,monospace', color: '#2563EB' }}>{withCites(children)}</code>,
    blockquote: ({ children }) => <blockquote style={{ borderLeft: '3px solid #E2E8F0', paddingLeft: 10, margin: '6px 0', color: '#6B7280', fontStyle: 'italic' }}>{withCites(children)}</blockquote>,
    a: ({ href, children }) => {
      // Guard: legacy cite hrefs must never navigate (dashboard / leave /app).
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
              onActivate={activateSource}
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

  const displayContent = rewriteCitationTagsToLinks(content || '', sources);
  const sections = onConceptMastery ? parseKapsulSections(displayContent) : null;

  const active = activeSourceIdx != null ? sources?.[activeSourceIdx] : null;

  return (
    <div style={{
      background: '#fff', border: '1px solid #E5E7EB', borderRadius: 20, overflow: 'hidden',
      boxShadow: '0 1px 3px rgba(15,23,42,.05)',
    }}>
      <div style={{
        padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 8,
        borderBottom: '1px solid #F1F5F9', background: modeObj.bg,
      }}>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: 5, background: '#fff',
          color: modeObj.color, border: `1px solid ${modeObj.bd}`, padding: '3px 9px',
          borderRadius: 9999, fontSize: 11, fontWeight: 700,
        }}>
          <StudentChatIcon name={modeObj.icon} size={11} color={modeObj.color} />
          {modeObj.label}
        </span>
        {streaming && (
          <span style={{ fontSize: 11, color: '#9CA3AF', marginLeft: 'auto' }}>
            {fr ? 'Réponse en cours…' : 'Generating…'}
          </span>
        )}
      </div>
      <div style={{ padding: '14px 18px' }}>
        {/* STABLE wrapper — never changes child count */}
        <div style={{ position: 'relative', fontSize: 14, color: '#374151', lineHeight: 1.75 }}>

          {/* Content area — always present, never switches type */}
          <div style={{ minHeight: (!content && streaming) ? '1.5em' : undefined }}>
            {!content && streaming ? (
              /* Empty streaming state — show typing dots, NOT a cursor span sibling */
              <span style={{
                display: 'inline-flex', gap: 4, alignItems: 'center', opacity: 0.5,
                padding: '2px 0',
              }}>
                <span style={{
                  width: 6, height: 6, borderRadius: '50%', background: 'currentColor',
                  animation: 'none',
                }} />
                <span style={{
                  width: 6, height: 6, borderRadius: '50%', background: 'currentColor',
                  animation: 'none',
                }} />
                <span style={{
                  width: 6, height: 6, borderRadius: '50%', background: 'currentColor',
                  animation: 'none',
                }} />
              </span>
            ) : sections ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {sections.map((section, i) => (
                  <div key={i}>
                    {section.label && (
                      <div style={{
                        fontSize: 10, fontWeight: 700, letterSpacing: '0.09em',
                        color: section.color, marginBottom: 5, textTransform: 'uppercase',
                      }}
                      >
                        {section.label}
                      </div>
                    )}
                    <div style={{
                      background: section.bg || 'transparent',
                      borderLeft: (section.key !== 'intro' && section.key !== 'sources')
                        ? `3px solid ${section.color}` : 'none',
                      borderRadius: section.key !== 'intro' ? '0 8px 8px 0' : 0,
                      padding: section.key !== 'intro' ? '10px 14px' : '0',
                      fontSize: 14, lineHeight: 1.65,
                    }}
                    >
                      {section.key === 'minicheck' ? (
                        <MiniCheckMCQ
                          content={section.content}
                          onMasteryCheck={(correct, q) => onConceptMastery?.(q, correct)}
                        />
                      ) : (
                        <ReactMarkdown
                          remarkPlugins={MARKDOWN_MATH_REMARK_PLUGINS}
                          rehypePlugins={MARKDOWN_MATH_REHYPE_PLUGINS}
                          components={mdComponents}
                        >
                          {section.content}
                        </ReactMarkdown>
                      )}
                    </div>
                  </div>
                ))}
                {streaming && (
                  <span
                    style={{
                      display: 'inline-block',
                      width: 2,
                      height: '1em',
                      background: '#2563EB',
                      marginLeft: 2,
                      verticalAlign: 'text-bottom',
                    }}
                    aria-hidden="true"
                  />
                )}
              </div>
            ) : (
              /* Has content — render it. Cursor is INSIDE this div, never outside. */
              <span style={{ display: 'block' }}>
                <ReactMarkdown
                  remarkPlugins={MARKDOWN_MATH_REMARK_PLUGINS}
                  rehypePlugins={MARKDOWN_MATH_REHYPE_PLUGINS}
                  components={mdComponents}
                >
                  {displayContent}
                </ReactMarkdown>
                {/* Cursor INLINE at the end of this same span, never a sibling of markdown output */}
                {streaming && (
                  <span
                    style={{
                      display: 'inline-block',
                      width: 2,
                      height: '1em',
                      background: '#2563EB',
                      marginLeft: 2,
                      verticalAlign: 'text-bottom',
                    }}
                    aria-hidden="true"
                  />
                )}
              </span>
            )}
          </div>
        </div>
        {sources?.length > 0 && (
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{
              fontSize: 10, fontWeight: 600, color: '#94A3B8',
              textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2,
            }}>
              {fr ? 'Sources' : 'Sources'}
            </div>
            {sources.slice(0, 5).map((s, i) => {
              const isActive = activeSourceIdx === i;
              const label = sourceDisplayTitle(s, i);
              return (
                <button
                  key={`${s.document_id || s.doc}-${s.chunk}-${i}`}
                  type="button"
                  onClick={() => activateSource(s, i)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10, padding: '7px 10px',
                    borderRadius: 8,
                    background: isActive ? '#ECFEFF' : '#F8FAFC',
                    border: `1px solid ${isActive ? '#A5F3FC' : '#F1F5F9'}`,
                    fontSize: 12,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    textAlign: 'left',
                    width: '100%',
                  }}
                >
                  <span style={{
                    fontFamily: 'ui-monospace,monospace', color: '#0891B2', fontWeight: 700,
                    background: '#ECFEFF', padding: '2px 6px', borderRadius: 4, fontSize: 10,
                  }}>
                    #{i + 1}
                  </span>
                  <span style={{ flex: 1, color: '#111827', fontWeight: 500, minWidth: 0 }}>
                    <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {label}
                    </span>
                    {s.chunk != null && (
                      <span style={{ fontSize: 10, color: '#94A3B8', fontWeight: 500 }}>
                        chunk {s.chunk}
                        {s.score != null ? ` · ${Math.round(s.score * 100)}%` : ''}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
            {active?.text && (
              <div style={{
                marginTop: 4, padding: '10px 12px', borderRadius: 8,
                background: '#F8FAFC', border: '1px solid #BFDBFE',
                fontSize: 11, fontFamily: 'ui-monospace,monospace',
                color: '#374151', lineHeight: 1.55, whiteSpace: 'pre-wrap',
                wordBreak: 'break-word', maxHeight: 140, overflowY: 'auto',
              }}>
                <div style={{ fontSize: 10, color: '#2563EB', fontWeight: 600, marginBottom: 6, fontFamily: 'inherit' }}>
                  {sourceDisplayTitle(active, activeSourceIdx)} · chunk {active.chunk}
                </div>
                {active.text}
                {active.text.length >= 300 && <span style={{ color: '#94A3B8' }}> […]</span>}
              </div>
            )}
          </div>
        )}
        {externalSourcesUsed?.fetched && externalSourcesUsed.sources_used?.length > 0 && (
          <div style={{ marginTop: sources?.length > 0 ? 8 : 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{
              fontSize: 10, fontWeight: 600, color: '#94A3B8',
              textTransform: 'uppercase', letterSpacing: '0.05em',
            }}>
              {t.liveDataUsedLabel || (fr ? 'Données en direct utilisées' : 'Live data used')}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {externalSourcesUsed.sources_used.map((sourceId) => (
                <span
                  key={sourceId}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '4px 10px',
                    borderRadius: 999,
                    fontSize: 11,
                    fontWeight: 600,
                    background: '#ECFDF5',
                    border: '1px solid #BBF7D0',
                    color: '#15803D',
                  }}
                >
                  {liveDataLabel(sourceId)}
                  <span aria-hidden="true">✓</span>
                </span>
              ))}
            </div>
          </div>
        )}
        {content && !streaming && onAddDoc && (
          <div style={{ display: 'flex', gap: 8, paddingTop: 12, marginTop: 12, borderTop: '1px solid #F1F5F9' }}>
            <button type="button" onClick={onAddDoc} style={{
              display: 'inline-flex', alignItems: 'center', gap: 7,
              background: '#2563EB', color: '#fff', border: 'none', padding: '9px 14px', borderRadius: 10,
              fontWeight: 600, fontSize: 13, fontFamily: 'inherit', cursor: 'pointer',
              boxShadow: '0 4px 12px -2px rgba(37,99,235,.3)',
            }}>
              <StudentChatIcon name="file-plus" size={14} color="#fff" />
              {fr ? 'Ajouter au document' : 'Add to document'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function StudentChatPanel({
  mode,
  onModeChange,
  onSend,
  disabled = false,
  streaming = false,
  apiMessages = [],
  hasDemo = false,
  onAddToDoc,
  sessionId = null,
  sourceCount = 0,
  onOpenSources,
  onBackToDocuments,
  mapOpen,
  mapGenerating,
  onToggleMap,
  onSocraticAnswer,
  onVerifySubmit,
  onPracticeSubmit,
  onFlashcardReview,
  onRevisionComplete,
  onConceptMastery,
  onMiniCheckComplete,
  enabledSources = [],
  onSourceToggle,
  onOpenSource,
  fr = true,
  seedPrompt = '',
  seedPromptKey = 0,
  onSeedPromptApplied,
  sessionKey = 'no-session',
  ficheSignalsEnabled = false,
  courseId = null,
}) {
  const { t } = useKapsul();
  const { showTip } = useHelperTips();
  const {
    hasActiveRules,
    primaryRule,
    blockedModeIds,
    boostedModeIds,
    limitedBadges,
  } = useActiveModeRules(courseId);
  const keyboardInset = useVisualViewportInset();
  const [val, setVal] = useState('');
  const [showSlash, setShowSlash] = useState(false);
  const [toast, setToast] = useState(null);
  const inputRef = useRef(null);
  const scrollRef = useRef(null);
  const lastSeedKeyRef = useRef(-1);
  const prevSessionKeyRef = useRef(sessionKey);
  const modeObj = getModeById(mode, fr);
  const visibleModeIds = getVisibleModeIds();
  const slashModes = STUDENT_MODES.filter((m) => visibleModeIds.includes(m.id));
  const liveDataActive = isLiveDataModeActive(mode);

  useEffect(() => {
    if (mode === 'practice') {
      showTip('tip_practice_mode');
    }
  }, [mode, showTip]);

  useEffect(() => {
    if (blockedModeIds.includes(mode)) {
      const fallback = visibleModeIds.find((id) => !blockedModeIds.includes(id));
      if (fallback) onModeChange(fallback);
    }
  }, [blockedModeIds, mode, onModeChange, visibleModeIds]);

  const ruleBanner = hasActiveRules ? (
    <div style={{
      fontSize: 12, color: '#1D4ED8', background: '#EFF6FF', border: '1px solid #BFDBFE',
      borderRadius: 8, padding: '8px 12px', lineHeight: 1.5,
    }}>
      📋 {fr ? 'Mode pédagogique actif' : 'Teaching mode active'}
      {primaryRule?.rule_type ? ` — ${primaryRule.rule_type}` : ''}
      {primaryRule?.ends_at
        ? ` · ${fr ? 'jusqu\'à' : 'until'} ${new Date(primaryRule.ends_at).toLocaleString(fr ? 'fr-FR' : 'en-GB')}`
        : ''}
      {primaryRule?.rationale ? ` · ${primaryRule.rationale}` : ''}
    </div>
  ) : null;

  const handleSourceToggle = useCallback((sourceId) => {
    const wasEnabled = enabledSources.includes(sourceId);
    onSourceToggle?.(sourceId);
    if (!wasEnabled) {
      showTip('tip_live_data_toggle');
    }
  }, [enabledSources, onSourceToggle, showTip]);

  const showToast = useCallback((msg, icon, tone) => setToast({ msg, icon, tone }), []);

  const insertPrompt = useCallback((text) => {
    const next = text || '';
    setVal(next);
    setShowSlash(next.trim().startsWith('/'));
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      const len = next.length;
      try {
        el.setSelectionRange(len, len);
      } catch {
        /* ignore */
      }
    });
  }, []);

  useEffect(() => {
    const pending = (seedPrompt || chatPersist.pendingDraftPrompt || '').trim();
    if (!pending) return;
    if (seedPromptKey <= lastSeedKeyRef.current && !chatPersist.pendingDraftPrompt) return;
    lastSeedKeyRef.current = seedPromptKey;
    insertPrompt(pending);
    chatPersist.pendingDraftPrompt = '';
    onSeedPromptApplied?.();
  }, [seedPrompt, seedPromptKey, insertPrompt, onSeedPromptApplied]);

  useEffect(() => {
    if (prevSessionKeyRef.current === sessionKey) return;
    prevSessionKeyRef.current = sessionKey;
    const pending = (chatPersist.pendingDraftPrompt || seedPrompt || '').trim();
    if (pending) {
      insertPrompt(pending);
      chatPersist.pendingDraftPrompt = '';
      onSeedPromptApplied?.();
      return;
    }
    setVal('');
    setShowSlash(false);
  }, [sessionKey, seedPrompt, insertPrompt, onSeedPromptApplied]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return undefined;
    const onFocus = () => {
      requestAnimationFrame(() => {
        try {
          el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        } catch {
          /* ignore */
        }
      });
    };
    el.addEventListener('focus', onFocus);
    return () => el.removeEventListener('focus', onFocus);
  }, []);

  const submit = useCallback((override) => {
    const text = (override ?? val).trim();
    if (!text || disabled) return;
    onSend(text, mode, [...enabledSources]);
    setVal('');
    setShowSlash(false);
  }, [val, disabled, onSend, mode, enabledSources]);

  const onKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  useEffect(() => {
    setShowSlash(val.trim().startsWith('/'));
  }, [val]);

  const visibleMessages = apiMessages.filter((m) => m && m.role);
  const hasConversation = visibleMessages.length > 0;
  const lastMessage = visibleMessages[visibleMessages.length - 1];
  const hasStructuredLatest = lastMessage && resolveStructuredTemplate(lastMessage);

  const messageRowKey = (m, i) => {
    const base = m.id ?? `msg-${i}`;
    const kind = resolveStructuredTemplate(m);
    if (kind === 'thinking') return `${base}-thinking`;
    if (kind) return `${base}-${kind}`;
    return base;
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !document.contains(el)) return undefined;
    const id = requestAnimationFrame(() => {
      try {
        if (el && document.contains(el)) {
          el.scrollTop = el.scrollHeight;
        }
      } catch {
        /* ignore scroll errors */
      }
    });
    return () => cancelAnimationFrame(id);
  }, [visibleMessages.length, streaming]);

  const demoUserQ = modeObj.demoQ;
  const suggestions = getModeSuggestions(mode, fr);

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#fefefe', minWidth: 0, minHeight: 0 }}>
      {toast && <Toast message={toast.msg} icon={toast.icon} tone={toast.tone} onDone={() => setToast(null)} />}

      <div style={{ padding: '8px 24px 0', flexShrink: 0 }}>
        {onBackToDocuments && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '0 0 10px',
            borderBottom: 'none',
          }}>
            <button
              type="button"
              onClick={onBackToDocuments}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background: 'none',
                border: '1px solid #E2E8F0',
                borderRadius: '8px',
                padding: '5px 12px',
                fontSize: '13px',
                fontWeight: 500,
                color: '#64748B',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                fontFamily: 'inherit',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#F8FAFC';
                e.currentTarget.style.color = '#1E293B';
                e.currentTarget.style.borderColor = '#CBD5E1';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'none';
                e.currentTarget.style.color = '#64748B';
                e.currentTarget.style.borderColor = '#E2E8F0';
              }}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
                <path d="M9 11L5 7L9 3" stroke="currentColor" strokeWidth="1.5"
                  strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {fr ? 'Changer de documents' : 'Change documents'}
            </button>
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, minWidth: 0, flexWrap: 'wrap' }}>
          {onToggleMap && (
            <button
              type="button"
              onClick={onToggleMap}
              disabled={mapGenerating}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                background: mapOpen ? '#EFF6FF' : '#F8FAFC',
                color: '#2563EB', border: `1px solid ${mapOpen ? '#BFDBFE' : '#E2E8F0'}`,
                padding: '6px 12px', borderRadius: 9999, fontSize: 12, fontWeight: 700,
                fontFamily: 'inherit', cursor: mapGenerating ? 'wait' : 'pointer',
              }}
            >
              {mapGenerating ? '⏳' : '🗺'} {fr ? 'Carte' : 'Map'}
            </button>
          )}
          <div style={{ flex: 1, minWidth: 8 }} />
          <button type="button" onClick={onOpenSources} style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: '#F0FDFA', color: '#0891B2', border: '1px solid #A5F3FC',
            padding: '6px 12px', borderRadius: 9999, fontSize: 12, fontWeight: 700,
            fontFamily: 'inherit', cursor: 'pointer',
          }}>
            <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#22C55E' }} />
            RAG · {sourceCount} {fr ? 'cours' : 'courses'}
          </button>
        </div>
        <div style={{ paddingBottom: 8 }}>
          <ModePicker
            mode={mode}
            setMode={onModeChange}
            fr={fr}
            showDescription
            hideDescriptionWhenConversation={hasConversation}
            blockedModeIds={blockedModeIds}
            boostedModeIds={boostedModeIds}
            limitedBadges={limitedBadges}
            ruleBanner={ruleBanner}
          />
        </div>
      </div>

      <div ref={scrollRef} style={{ flex: 1, overflow: 'auto', padding: '12px 28px', minHeight: 0, position: 'relative', zIndex: 0 }}>
        <div style={{
          maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16,
          paddingBottom: hasStructuredLatest ? 280 : 16,
        }}>
          {hasDemo && visibleMessages.length === 0 && (
            <div key={`demo-${mode}`}>
              <div style={{ display: 'flex', gap: 11, flexDirection: 'row-reverse', marginBottom: 16 }}>
                <div style={{
                  width: 28, height: 28, borderRadius: '50%', background: '#CBD5E1', flexShrink: 0,
                  color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 11, fontWeight: 700,
                }}>CD</div>
                <div style={{ maxWidth: '78%' }}>
                  <div style={{
                    background: '#F1F5F9', borderRadius: 16, padding: '11px 15px',
                    fontSize: 14, lineHeight: 1.6, color: '#1E293B',
                  }}>{demoUserQ}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 11 }}>
                <KMark size={28} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <AIResponse
                    key={mode}
                    modeId={mode}
                    modeObj={modeObj}
                    fr={fr}
                    onAddDoc={() => {
                      if (!sessionId) return;
                      addDocumentBlock(sessionId, 'explanation', {
                        summary: modeObj?.summary,
                        steps: modeObj?.steps,
                        example: modeObj?.example,
                        mode: 'explain',
                      }).then(() => {
                        showToast(fr ? 'Ajouté au document ✓' : 'Added to document ✓', 'file-check', 'blue');
                      }).catch((e) => console.error('[addDoc]', e));
                    }}
                    onFlashcard={() => showToast(fr ? 'Flashcard créée · Révision dans 3 jours' : 'Flashcard created', 'layers', 'violet')}
                    onTest={() => showToast(fr ? 'Session de test lancée' : 'Test session started', 'check-circle', 'green')}
                  />
                </div>
              </div>
            </div>
          )}

          {!hasDemo && visibleMessages.length === 0 && (
            <div style={{ textAlign: 'center', padding: '24px 0' }}>
              <p style={{ margin: '0 0 16px', fontSize: 14, color: '#6B7280' }}>
                {fr ? 'Pose ta question ci-dessous pour commencer.' : 'Ask your question below to get started.'}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                {suggestions.map((s) => (
                  <button key={`sug-${s}`} type="button" onClick={() => submit(s)} style={{
                    padding: '8px 14px', background: '#fff', border: '1px solid #E5E7EB',
                    borderRadius: 999, fontSize: 13, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit',
                  }}>{s}</button>
                ))}
              </div>
            </div>
          )}

          {visibleMessages.map((m, i) => {
            const isUser = m.role === 'user';
            const isLast = i === visibleMessages.length - 1;
            const isLastAssistant = !isUser && isLast;
            const isStreamingThis = streaming && isLastAssistant;
            const rowKey = messageRowKey(m, i);

            if (m.langSwitch) {
              return (
                <div
                  key={rowKey}
                  data-testid="lang-switch-divider"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '10px 0',
                    margin: '4px 0',
                  }}
                >
                  <div style={{ flex: 1, height: 1, background: '#E5E7EB' }} />
                  <span style={{
                    fontSize: 11,
                    color: '#9CA3AF',
                    fontWeight: 500,
                    textAlign: 'center',
                    lineHeight: 1.45,
                    maxWidth: '85%',
                  }}
                  >
                    {m.content}
                  </span>
                  <div style={{ flex: 1, height: 1, background: '#E5E7EB' }} />
                </div>
              );
            }

            if (!isUser && m.isError) {
              return (
                <div key={rowKey} style={{ display: 'flex', gap: 11 }}>
                  <KMark size={28} />
                  <div style={{
                    maxWidth: '92%', flex: 1, minWidth: 0,
                    padding: '11px 15px', borderRadius: 16,
                    background: '#FFF1F2', border: '1px solid #FECDD3',
                    color: '#BE123C', fontSize: 14, lineHeight: 1.6,
                  }}>
                    {m.content}
                  </div>
                </div>
              );
            }

            if (!isUser && resolveStructuredTemplate(m) === 'thinking') {
              return (
                <div key={rowKey} style={{ width: '100%', position: 'relative', zIndex: 1 }}>
                  <SocraticThinking label={m.thinkingLabel} />
                </div>
              );
            }

            if (!isUser && resolveStructuredTemplate(m) === 'socratic') {
              return (
                <div key={rowKey} style={{ width: '100%', position: 'relative', zIndex: 1, marginBottom: isLast ? 8 : 0 }}>
                  <TemplateSocratic
                    data={m.socraticData}
                    onAnswer={onSocraticAnswer}
                    isLatest={isLast}
                    superseded={Boolean(m.structuredSuperseded)}
                  />
                  <PostResponseActions
                    conceptId={m.concept_id}
                    turnId={m.turn_id}
                    visible={Boolean(m.gradeCompleted)}
                    onInsertPrompt={insertPrompt}
                    onModeChange={onModeChange}
                    currentMode={mode}
                    disabled={disabled || streaming}
                  />
                </div>
              );
            }

            if (!isUser && resolveStructuredTemplate(m) === 'practice') {
              const data = m.practiceData;
              return (
                <div key={rowKey} style={{ width: '100%', position: 'relative', zIndex: 1, marginBottom: isLast ? 8 : 0 }}>
                  <TemplatePractice
                    data={data}
                    messageId={m.id}
                    onSubmit={onPracticeSubmit}
                    ficheSignalsEnabled={ficheSignalsEnabled}
                    sessionId={sessionId}
                    courseId={courseId}
                    conceptId={m.concept_id}
                    onAddDoc={() => {
                      if (!sessionId) return;
                      addDocumentBlock(sessionId, 'exercise', {
                        context: data.context,
                        questions: data.questions,
                        correction: data.correction,
                        difficulty: data.difficulty,
                      }).then(() => {
                        showToast(fr ? 'Exercice ajouté ✓' : 'Exercise added ✓', 'dumbbell', 'orange');
                      }).catch((e) => console.error('[addDoc]', e));
                    }}
                  />
                  <PostResponseActions
                    conceptId={m.concept_id}
                    turnId={m.turn_id}
                    visible={Boolean(m.gradeCompleted)}
                    onInsertPrompt={insertPrompt}
                    onModeChange={onModeChange}
                    currentMode={mode}
                    disabled={disabled || streaming}
                  />
                </div>
              );
            }

            if (!isUser && resolveStructuredTemplate(m) === 'verify') {
              const data = m.verifyData;
              return (
                <div key={rowKey} style={{ width: '100%', position: 'relative', zIndex: 1, marginBottom: isLast ? 8 : 0 }}>
                  <TemplateVerify
                    data={data}
                    messageId={m.id}
                    fr={fr}
                    onSubmit={onVerifySubmit}
                    ficheSignalsEnabled={ficheSignalsEnabled}
                    sessionId={sessionId}
                    courseId={courseId}
                    conceptId={m.concept_id}
                    onAddDoc={() => {
                      if (!sessionId) return;
                      addDocumentBlock(sessionId, 'quiz', {
                        questions: data.questions,
                        totalQuestions: data.questions?.length || 0,
                      }).then(() => {
                        showToast(fr ? 'Quiz ajouté ✓' : 'Quiz added ✓', 'check-circle', 'green');
                      }).catch((e) => console.error('[addDoc]', e));
                    }}
                  />
                  <PostResponseActions
                    conceptId={m.concept_id}
                    turnId={m.turn_id}
                    visible={Boolean(m.gradeCompleted)}
                    onInsertPrompt={insertPrompt}
                    onModeChange={onModeChange}
                    currentMode={mode}
                    disabled={disabled || streaming}
                  />
                </div>
              );
            }

            if (!isUser && resolveStructuredTemplate(m) === 'revision') {
              const data = m.revisionData;
              return (
                <div key={rowKey} style={{ width: '100%', position: 'relative', zIndex: 1, marginBottom: isLast ? 8 : 0 }}>
                  <TemplateRevision
                    data={data}
                    messageId={m.id}
                    onCardReview={onFlashcardReview}
                    onDeckComplete={onRevisionComplete}
                    onAddDoc={() => {
                      if (!sessionId) return;
                      addDocumentBlock(sessionId, 'flashcard', {
                        cards: data.cards,
                        subject: data.subject,
                        totalCards: data.cards?.length || 0,
                      }).then(() => {
                        showToast(fr ? 'Flashcards ajoutées ✓' : 'Flashcards added ✓', 'repeat', 'violet');
                      }).catch((e) => console.error('[addDoc]', e));
                    }}
                  />
                  <PostResponseActions
                    conceptId={m.concept_id}
                    turnId={m.turn_id}
                    visible={Boolean(m.gradeCompleted)}
                    onInsertPrompt={insertPrompt}
                    onModeChange={onModeChange}
                    currentMode={mode}
                    disabled={disabled || streaming}
                  />
                </div>
              );
            }

            return (
              <div key={rowKey} style={{
                display: 'flex', gap: 11, flexDirection: isUser ? 'row-reverse' : 'row',
              }}>
                {isUser ? (
                  <div style={{
                    width: 28, height: 28, borderRadius: '50%', background: '#CBD5E1', flexShrink: 0,
                    color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 11, fontWeight: 700,
                  }}>CD</div>
                ) : (
                  <KMark size={28} />
                )}
                <div style={{
                  maxWidth: isUser ? '78%' : '92%', flex: isUser ? 'unset' : 1, minWidth: 0,
                }}>
                  {isUser ? (
                    <div style={{
                      background: '#F1F5F9', borderRadius: 16, padding: '11px 15px',
                      fontSize: 14, lineHeight: 1.6, color: '#1E293B',
                    }}>{m.content}</div>
                  ) : (
                    <>
                      <AssistantAnswerCard
                        content={m.content}
                        streaming={isStreamingThis}
                        sources={m.sources}
                        externalSourcesUsed={m.externalSourcesUsed}
                        modeObj={getModeById(m.generationModeId || mode, fr)}
                        fr={fr}
                        t={t}
                        onOpenSource={onOpenSource}
                        onConceptMastery={onConceptMastery}
                        onAddDoc={m.content ? () => {
                          if (sessionId) {
                            addDocumentBlock(sessionId, 'explanation', {
                              text: m.content,
                              mode,
                            }).then(() => {
                              showToast(fr ? 'Ajouté au document ✓' : 'Added to document ✓', 'file-check', 'blue');
                            }).catch((e) => console.error('[addDoc]', e));
                          }
                          onAddToDoc?.(m.content);
                        } : undefined}
                      />
                      {!isStreamingThis && m.miniCheckData?.length > 0 && (
                        <MiniCheckQuiz
                          questions={m.miniCheckData}
                          conceptId={m.concept_id}
                          fr={fr}
                          onComplete={(results) => onMiniCheckComplete?.({
                            ...results,
                            messageId: m.id,
                          })}
                        />
                      )}
                      {!isStreamingThis && m.embeddedExerciseData && (
                        !m.miniCheckData?.length || m.miniCheckCompleted
                      ) && (
                        <TemplatePractice
                          data={m.embeddedExerciseData}
                          messageId={m.id}
                          onSubmit={onPracticeSubmit}
                          isEmbedded
                          ficheSignalsEnabled={ficheSignalsEnabled}
                          sessionId={sessionId}
                          courseId={courseId}
                          conceptId={m.concept_id}
                        />
                      )}
                      {!isStreamingThis && m.content && (
                        !m.miniCheckData?.length || m.miniCheckCompleted
                      ) && (
                        <PostResponseActions
                          conceptId={m.concept_id}
                          turnId={m.turn_id}
                          visible={Boolean(m.content && m.concept_id)}
                          onInsertPrompt={insertPrompt}
                          onModeChange={onModeChange}
                          currentMode={mode}
                          disabled={disabled || streaming}
                        />
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div
        className="kapsul-chat-composer"
        style={{
        padding: '0 28px 22px',
        paddingBottom: keyboardInset > 0
          ? `${22 + keyboardInset}px`
          : undefined,
        flexShrink: 0,
        position: 'sticky',
        bottom: 0,
        zIndex: 10,
        background: '#fefefe',
        boxShadow: hasStructuredLatest ? '0 -12px 24px rgba(15,23,42,0.06)' : 'none',
      }}>
        <div style={{ maxWidth: 720, margin: '0 auto', position: 'relative' }}>
          {showSlash && (
            <div style={{
              position: 'absolute', bottom: '100%', left: 0, right: 0, marginBottom: 8,
              background: '#fff', border: '1px solid #F1F5F9', borderRadius: 16, padding: 8,
              boxShadow: '0 8px 30px rgba(0,0,0,.08)', zIndex: 5,
            }}>
              <div style={{
                padding: '5px 10px 3px', fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
                letterSpacing: '0.1em', color: '#9CA3AF',
              }}>
                {fr ? 'Modes pédagogiques' : 'Pedagogical modes'}
              </div>
              {slashModes.map((m) => (
                <button key={m.id} type="button" onClick={() => { onModeChange(m.id); setVal(''); inputRef.current?.focus(); }} style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 8,
                  cursor: 'pointer', width: '100%', border: 'none', background: 'transparent', fontFamily: 'inherit', textAlign: 'left',
                }}>
                  <StudentChatIcon name={m.icon} size={14} color={m.color} />
                  <span style={{ fontWeight: 700, color: m.color, fontSize: 13, fontFamily: 'ui-monospace,monospace' }}>/{m.label}</span>
                  <span style={{ fontSize: 12, color: '#6B7280' }}>{m.sub}</span>
                </button>
              ))}
            </div>
          )}
          <div style={{
            background: '#fff', border: '1px solid #E5E7EB', borderRadius: 22,
            boxShadow: '0 4px 24px rgba(15,23,42,.06)',
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 16px 4px',
              borderBottom: '1px solid #F1F5F9',
              flexWrap: 'wrap',
              background: '#F8FAFC',
            }}
            title={!liveDataActive ? t.liveDataNotUsedInMode : undefined}
            >
              <span style={{
                fontSize: 10, fontWeight: 600, color: '#94A3B8',
                textTransform: 'uppercase', letterSpacing: '0.05em', marginRight: 4,
                whiteSpace: 'nowrap',
              }}>
                {t.liveDataHeader}
              </span>
              <span style={{
                fontSize: 10, color: '#CBD5E1', fontWeight: 500,
                flexBasis: '100%', marginTop: -2, marginBottom: 2,
              }}>
                {t.liveDataSubtitle}
              </span>
              <span style={{ fontSize: 9, color: '#94A3B8', fontWeight: 500 }}>
                {fr ? 'Données FR' : 'French Data'}
              </span>
              {DATA_SOURCES.filter((s) => s.group === 'french').map((source) => (
                <SourceToggle
                  key={source.id}
                  source={source}
                  active={enabledSources.includes(source.id)}
                  onToggle={handleSourceToggle}
                  disabled={!liveDataActive}
                />
              ))}
              <span style={{ color: '#E2E8F0', fontSize: 14 }}>|</span>
              <span style={{ fontSize: 9, color: '#94A3B8', fontWeight: 500 }}>
                {fr ? 'Données Éco' : 'Economic Data'}
              </span>
              {DATA_SOURCES.filter((s) => s.group === 'economic').map((source) => (
                <SourceToggle
                  key={source.id}
                  source={source}
                  active={enabledSources.includes(source.id)}
                  onToggle={handleSourceToggle}
                  disabled={!liveDataActive}
                />
              ))}
              {!liveDataActive && (
                <span style={{ fontSize: 10, color: '#94A3B8', fontStyle: 'italic' }}>
                  {t.liveDataNotUsedInMode}
                </span>
              )}
              {enabledSources.length > 0 && (
                <span style={{
                  marginLeft: 'auto',
                  fontSize: 10,
                  color: '#16A34A',
                  fontWeight: 600,
                }}>
                  {enabledSources.length} {fr ? 'active(s)' : 'active'}
                </span>
              )}
            </div>
            <div style={{ padding: '14px 18px 0' }}>
              <textarea
                ref={inputRef}
                value={val}
                onChange={(e) => setVal(e.target.value)}
                onKeyDown={onKey}
                disabled={disabled}
                placeholder={fr
                  ? `Mode ${modeObj.label} — pose ta question ou colle un passage de cours…`
                  : `${modeObj.label} mode — ask your question or paste course text…`}
                rows={1}
                style={{
                  width: '100%', border: 'none', outline: 'none', resize: 'none',
                  fontFamily: 'inherit', fontSize: 14, color: '#111827', background: 'transparent',
                  minHeight: 24, lineHeight: 1.5, opacity: disabled ? 0.6 : 1,
                }}
              />
            </div>
            <div style={{ padding: '8px 14px 14px', display: 'flex', alignItems: 'center', gap: 7 }}>
              <button type="button" title={fr ? 'Joindre un fichier' : 'Attach file'} className="kapsul-touch-target" style={{
                width: 44, height: 44, minWidth: 44, minHeight: 44,
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                background: 'transparent', border: 'none', borderRadius: 8, cursor: 'pointer', color: '#6B7280',
                padding: 0,
              }}>
                <Icons.Upload size={18} />
              </button>
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 5, background: modeObj.bg,
                color: modeObj.color, border: `1px solid ${modeObj.bd}`, padding: '4px 9px',
                borderRadius: 9999, fontSize: 11, fontWeight: 700,
              }}>
                <StudentChatIcon name={modeObj.icon} size={11} color={modeObj.color} />
                {modeObj.label}
              </span>
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 5, background: '#F0FDFA',
                color: '#0891B2', border: '1px solid #A5F3FC', padding: '4px 9px',
                borderRadius: 9999, fontSize: 11, fontWeight: 700,
              }}>
                <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#22C55E' }} />
                RAG
              </span>
              <div style={{ flex: 1 }} />
              <button type="button" onClick={() => submit()} disabled={disabled || !val.trim()} style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                background: val.trim() && !disabled ? '#2563EB' : '#F1F5F9',
                color: val.trim() && !disabled ? '#fff' : '#9CA3AF',
                border: 'none', padding: '9px 16px', borderRadius: 12, fontWeight: 700, fontSize: 13,
                fontFamily: 'inherit', cursor: disabled || !val.trim() ? 'not-allowed' : 'pointer',
                boxShadow: val.trim() && !disabled ? '0 4px 12px -2px rgba(37,99,235,.35)' : 'none',
                transition: 'all 200ms',
              }}>
                <StudentChatIcon name="arrow-up" size={14} color={val.trim() && !disabled ? '#fff' : '#9CA3AF'} />
                {t.chatAskKapsul}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
