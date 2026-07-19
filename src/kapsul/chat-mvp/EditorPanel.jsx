import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import {
  MARKDOWN_MATH_REMARK_PLUGINS,
  MARKDOWN_MATH_REHYPE_PLUGINS,
} from './markdownMath.js';
import { fetchSuggestions, generateDiagram, addDocumentBlock, getDocument } from './api.js';
import { DiagramModal } from './DiagramModal.jsx';
import { isDiagramWorthySuggestion, blockContentToDiagram } from './diagramUtils.js';
import { KapsulIcons as Icons } from '../icons.jsx';
import { useKapsul } from '../shell.jsx';
import { localizeMasterMarkdown } from '../i18n.js';
import { useDemoMode } from '../../demo/demoMode.jsx';
import { STUDENT_SIDEBAR_FLAGS } from '../student/sidebarFeatureFlags.js';
import { useHelperTips } from '../onboarding/HelperTipsContext.jsx';

function applySuggestionToContent(content, suggestion) {
  if (!content || !suggestion) return content;
  const parts = content.split(/(?=\n#{1,3} )/);
  const idx = suggestion.section_index;
  if (idx == null || idx < 0 || idx >= parts.length) return content;
  const note = `\n\n> ✦ **Suggestion Kapsul :** ${suggestion.text}\n`;
  parts[idx] = `${parts[idx]}${note}`;
  return parts.join('');
}

function KapsulSuggestionCard({
  suggestion,
  labels,
  onAdd,
  onTransform,
  onDismiss,
  showTransform,
}) {
  return (
    <div style={{
      margin: '12px 0',
      background: '#ECFEFF',
      borderLeft: '3px solid #06B6D4',
      borderRadius: '0 10px 10px 0',
      padding: '10px 14px',
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
    }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <div style={{
          width: 20, height: 20, borderRadius: 6,
          background: 'linear-gradient(135deg,#2563EB,#06B6D4)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0, marginTop: 1,
        }}
        >
          <Icons.Sparkle size={11} style={{ color: '#fff' }} />
        </div>
        <div>
          <div style={{
            fontSize: 11, fontWeight: 700, color: '#0E7490',
            textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 3,
          }}
          >
            {labels.kapsulSuggestion}
          </div>
          <div style={{ fontSize: 13, color: '#0E7490', lineHeight: 1.5 }}>{suggestion.text}</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 6, paddingLeft: 28, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={onAdd}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 5,
            background: '#06B6D4', color: '#fff', border: 'none',
            padding: '5px 10px', borderRadius: 7, fontWeight: 600, fontSize: 11,
            fontFamily: 'inherit', cursor: 'pointer',
          }}
        >
          {labels.addBtn}
        </button>
        {showTransform && (
          <button
            type="button"
            onClick={onTransform}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              background: '#CFFAFE', color: '#0E7490', border: '1px solid #A5F3FC',
              padding: '5px 10px', borderRadius: 7, fontWeight: 600, fontSize: 11,
              fontFamily: 'inherit', cursor: 'pointer',
            }}
          >
            {labels.transformToDiagram}
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          style={{
            background: 'transparent', border: 'none', color: '#0E7490',
            fontSize: 11, fontWeight: 500, fontFamily: 'inherit', cursor: 'pointer',
          }}
        >
          {labels.ignore}
        </button>
      </div>
    </div>
  );
}

function renderDocumentWithSuggestions(content, suggestions, dismissed, onDismiss, onAdd, onTransform, labels) {
  if (!content) return null;

  const parts = content.split(/(?=\n#{1,3} )/);
  const activeSuggestions = suggestions.filter((s) => !dismissed.has(s.id));

  return parts.map((part, idx) => {
    const suggestion = activeSuggestions.find((s) => s.section_index === idx);

    return (
      <div key={idx}>
        <ReactMarkdown
          remarkPlugins={MARKDOWN_MATH_REMARK_PLUGINS}
          rehypePlugins={MARKDOWN_MATH_REHYPE_PLUGINS}
          components={{
            h1: ({ children }) => (
              <h1 style={{
                fontSize: '24px', fontWeight: 800, color: '#0F172A',
                lineHeight: 1.25, margin: '0 0 6px',
              }}>{children}</h1>
            ),
            h2: ({ children }) => (
              <h2 style={{
                fontSize: '18px', fontWeight: 700, color: '#1E293B',
                margin: '24px 0 10px', paddingBottom: '4px',
              }}>{children}</h2>
            ),
            h3: ({ children }) => (
              <h3 style={{
                fontSize: '15px', fontWeight: 600, color: '#334155',
                margin: '16px 0 6px',
              }}>{children}</h3>
            ),
            p: ({ children }) => (
              <p style={{
                fontSize: '14px', lineHeight: '1.75',
                color: '#334155', margin: '0 0 12px',
              }}>{children}</p>
            ),
            strong: ({ children }) => (
              <strong style={{ fontWeight: 600, color: '#0F172A' }}>{children}</strong>
            ),
            ul: ({ children }) => (
              <ul style={{ paddingLeft: '20px', margin: '8px 0 12px' }}>{children}</ul>
            ),
            ol: ({ children }) => (
              <ol style={{ paddingLeft: '20px', margin: '8px 0 12px' }}>{children}</ol>
            ),
            li: ({ children }) => (
              <li style={{ marginBottom: '5px', color: '#334155', fontSize: '14px', lineHeight: '1.65' }}>
                {children}
              </li>
            ),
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
          }}
        >
          {part}
        </ReactMarkdown>

        {suggestion && (
          <KapsulSuggestionCard
            suggestion={suggestion}
            labels={labels}
            showTransform={isDiagramWorthySuggestion(suggestion)}
            onAdd={() => onAdd?.(suggestion)}
            onTransform={() => {
              const sourceText = part?.slice(0, 2000) || '';
              onTransform?.({ suggestion, sourceText });
            }}
            onDismiss={() => onDismiss(suggestion.id)}
          />
        )}
      </div>
    );
  });
}

export function EditorPanel({
  onClose,
  highlight = false,
  fill = false,
  content = '',
  onContentChange,
  docTitle,
  docMeta,
  sessionId = null,
  fileNames,
  onRequestEnglishSummary,
}) {
  const { lang, t } = useKapsul();
  const { t: tc } = useTranslation('common');
  const { showTip } = useHelperTips();
  const { demoMode } = useDemoMode();
  const fr = lang === 'fr';
  const [tab, setTab] = useState('kapsul');
  const [editMode, setEditMode] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [dismissed, setDismissed] = useState(new Set());
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [suggestionsLoaded, setSuggestionsLoaded] = useState(false);
  const [diagramModal, setDiagramModal] = useState({
    open: false,
    suggestion: null,
    sourceText: '',
    lastInserted: null,
  });
  const [savedDiagrams, setSavedDiagrams] = useState([]);
  const [insertError, setInsertError] = useState(null);

  useEffect(() => {
    showTip('tip_editor_diagram', tc('helperTipEditorDiagram'));
  }, [showTip, tc]);

  useEffect(() => {
    setSuggestionsLoaded(false);
    setSuggestions([]);
    setDismissed(new Set());
    setSavedDiagrams([]);
    setInsertError(null);
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) {
      setSavedDiagrams([]);
      return;
    }
    getDocument(sessionId)
      .then((doc) => {
        const diagrams = (doc?.blocks || [])
          .filter((b) => b.block_type === 'diagram')
          .map((b) => blockContentToDiagram({ ...b.content, id: b.id, persisted: true }));
        setSavedDiagrams(diagrams);
      })
      .catch(() => setSavedDiagrams([]));
  }, [sessionId]);

  useEffect(() => {
    setSuggestionsLoaded(false);
    setSuggestions([]);
    setDismissed(new Set());
  }, [lang]);

  useEffect(() => {
    if (!sessionId || suggestionsLoaded) return;
    if (!content || content.length < 100) return;

    setLoadingSuggestions(true);
    fetchSuggestions(sessionId, lang)
      .then((data) => {
        setSuggestions(data.suggestions || []);
        setSuggestionsLoaded(true);
      })
      .catch(() => setSuggestions([]))
      .finally(() => setLoadingSuggestions(false));
  }, [sessionId, content, suggestionsLoaded, lang]);

  const showStudioTabs = demoMode || (
    STUDENT_SIDEBAR_FLAGS.word !== false
    || STUDENT_SIDEBAR_FLAGS.ppt !== false
    || STUDENT_SIDEBAR_FLAGS.excel !== false
  );

  const tabs = [
    { id: 'kapsul', label: t.kapsulEditor, color: '#2563EB' },
    ...(showStudioTabs ? [
      { id: 'word', label: t.msWord, color: '#1E40AF' },
      { id: 'notion', label: t.notion, color: '#111827' },
    ] : []),
  ];

  useEffect(() => {
    if (!showStudioTabs && tab !== 'kapsul') setTab('kapsul');
  }, [showStudioTabs, tab]);

  const title = docTitle || t.sessionDocument;
  const meta  = docMeta  || t.aggregatedCourses;
  const filesLabel = fileNames || meta;
  const displayContent = useMemo(
    () => localizeMasterMarkdown(content, lang),
    [content, lang],
  );
  const suggestionLabels = {
    kapsulSuggestion: t.kapsulSuggestion,
    addBtn: t.addBtn,
    transformToDiagram: t.transformToDiagram,
    ignore: t.ignore,
  };

  const displayedDiagrams = (() => {
    const byKey = new Map();
    for (const d of savedDiagrams) {
      if (d?.svgData) byKey.set(d.id || d.title, d);
    }
    if (diagramModal.lastInserted?.svgData) {
      byKey.set(`last-${diagramModal.lastInserted.title}`, {
        ...blockContentToDiagram(diagramModal.lastInserted),
        id: 'last-inserted',
        persisted: true,
      });
    }
    return [...byKey.values()];
  })();

  return (
    <div style={{
      width: fill ? '100%' : '50%',
      minWidth: 320,
      display: 'flex', flexDirection: 'column',
      background: '#ffffff',
      borderLeft: '1px solid #E5E7EB',
      outline: highlight ? '2px solid #2563EB' : 'none',
      transition: 'outline 400ms',
    }}>
      {/* Tab bar */}
      <div style={{
        height: 52, padding: '0 12px', display: 'flex', alignItems: 'center', gap: 3,
        borderBottom: '1px solid #E5E7EB', background: '#F8FAFC', flexShrink: 0,
      }}>
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button key={t.id} type="button" onClick={() => setTab(t.id)} style={{
              display: 'inline-flex', alignItems: 'center', gap: 7,
              padding: '7px 13px', borderRadius: 8,
              background: active ? '#fff' : 'transparent',
              border: active ? '1px solid #E5E7EB' : '1px solid transparent',
              color: active ? t.color : '#6B7280',
              fontWeight: 600, fontSize: 12, fontFamily: 'inherit', cursor: 'pointer',
              boxShadow: active ? '0 1px 2px rgba(15,23,42,.04)' : 'none',
            }}>
              <Icons.File size={13} color={active ? t.color : '#9CA3AF'} />
              {t.label}
              {active && <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#22C55E', marginLeft: 1 }} />}
            </button>
          );
        })}
        <div style={{ flex: 1 }} />
        {tab === 'kapsul' && content && (
          <button type="button" onClick={() => setEditMode((v) => !v)} style={{
            fontSize: 11, fontWeight: 600, padding: '4px 10px', borderRadius: 6,
            border: '1px solid #E2E8F0', background: editMode ? '#EFF6FF' : '#fff',
            color: editMode ? '#2563EB' : '#6B7280', cursor: 'pointer', fontFamily: 'inherit',
          }}>
            {editMode ? t.preview : t.edit}
          </button>
        )}
        <span style={{ fontSize: 11, color: '#22C55E', fontWeight: 600, marginLeft: 6 }}>{t.autoSaved}</span>
        {onClose && (
          <button
            type="button"
            data-testid="editor-panel-collapse"
            onClick={onClose}
            title={fr ? 'Masquer le document' : 'Hide document'}
            aria-label={fr ? 'Masquer le document' : 'Hide document'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              marginLeft: 8,
              padding: '5px 10px',
              borderRadius: 8,
              border: '1px solid #E2E8F0',
              background: '#fff',
              cursor: 'pointer',
              color: '#64748B',
              fontSize: 11,
              fontWeight: 600,
              fontFamily: 'inherit',
              flexShrink: 0,
            }}
          >
            <Icons.X size={14} color="#94A3B8" />
            {fr ? 'Masquer' : 'Hide'}
          </button>
        )}
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflow: 'auto', background: '#fff', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        {tab === 'kapsul' ? (
          content ? (
            editMode ? (
              <div style={{ padding: '24px 32px', height: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
                <textarea
                  value={content}
                  onChange={(e) => onContentChange?.(e.target.value)}
                  style={{
                    flex: 1, width: '100%', minHeight: 360, border: '1px solid #E5E7EB',
                    borderRadius: 10, padding: '14px 16px', outline: 'none',
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fontSize: 13, lineHeight: 1.65, color: '#374151', resize: 'vertical',
                    background: '#FAFAFA', boxSizing: 'border-box',
                  }}
                />
              </div>
            ) : (
              <div style={{
                padding: '24px',
                fontFamily: "'Inter', -apple-system, sans-serif",
                overflowY: 'auto',
                flex: 1,
              }}
              >
                <div style={{ marginBottom: '20px' }}>
                  <div style={{
                    fontSize: '10px', fontWeight: 700,
                    letterSpacing: '0.1em', color: '#94A3B8',
                    textTransform: 'uppercase', marginBottom: '8px',
                  }}
                  >
                    {t.masterMdSessionRag}
                  </div>
                  {title && (
                    <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#0F172A', lineHeight: 1.25, margin: '0 0 6px' }}>
                      {title}
                    </h1>
                  )}
                  <div style={{ fontSize: '12px', color: '#94A3B8', marginTop: '4px' }}>
                    {filesLabel || t.analyzedDocuments}
                  </div>
                  {!fr && (
                    <div
                      data-testid="master-md-lang-note"
                      style={{
                        marginTop: 12,
                        padding: '12px 14px',
                        borderRadius: 8,
                        background: '#EFF6FF',
                        border: '1px solid #BFDBFE',
                        color: '#1E40AF',
                        fontSize: 12,
                        lineHeight: 1.55,
                      }}
                    >
                      <div style={{ fontWeight: 600, marginBottom: 6 }}>
                        📚 Document content is in French (original SKEMA source material).
                      </div>
                      <div style={{ marginBottom: onRequestEnglishSummary ? 10 : 0 }}>
                        Section headings have been translated to English. The body text stays
                        in French — it cannot switch without re-synthesis. To read this material
                        in English, ask for a summary in Explanation mode.
                      </div>
                      {onRequestEnglishSummary && (
                        <button
                          type="button"
                          data-testid="master-md-en-summary-btn"
                          onClick={onRequestEnglishSummary}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '6px 12px',
                            borderRadius: 7,
                            border: '1px solid #93C5FD',
                            background: '#fff',
                            color: '#1D4ED8',
                            fontSize: 12,
                            fontWeight: 600,
                            fontFamily: 'inherit',
                            cursor: 'pointer',
                          }}
                        >
                          Get English summary
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {loadingSuggestions && (
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '6px',
                    fontSize: '12px', color: '#94A3B8', marginBottom: '16px',
                  }}
                  >
                    <span style={{
                      width: '8px', height: '8px', borderRadius: '50%',
                      background: '#2563EB', opacity: 0.6,
                    }} />
                    {t.analyzingDocument}
                  </div>
                )}

                {insertError && (
                  <div style={{
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    borderRadius: 10,
                    padding: '10px 14px',
                    color: '#B91C1C',
                    fontSize: 13,
                    marginBottom: 16,
                  }}
                  >
                    {insertError}
                  </div>
                )}

                {renderDocumentWithSuggestions(
                  displayContent,
                  suggestions,
                  dismissed,
                  (id) => setDismissed((prev) => new Set([...prev, id])),
                  (suggestion) => {
                    const updated = applySuggestionToContent(content, suggestion);
                    onContentChange?.(updated);
                    setDismissed((prev) => new Set([...prev, suggestion.id]));
                  },
                  ({ suggestion, sourceText }) => {
                    setDiagramModal({
                      open: true,
                      suggestion,
                      sourceText,
                      lastInserted: null,
                    });
                  },
                  suggestionLabels,
                )}

                {displayedDiagrams.length > 0 && (
                  <div style={{ marginTop: 32, padding: '0 16px' }}>
                    <div style={{
                      fontSize: 11, fontWeight: 700, color: '#94A3B8',
                      letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 16,
                    }}
                    >
                      {t.generatedDiagrams}
                    </div>
                    {displayedDiagrams.map((diagram) => (
                      <div
                        key={diagram.id || diagram.title}
                        style={{
                          border: '1px solid #E5E7EB', borderRadius: 14, padding: 16,
                          background: '#fff', marginBottom: 16,
                        }}
                      >
                        <div style={{
                          display: 'flex', alignItems: 'center', gap: 8,
                          fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 12,
                        }}
                        >
                          <span>✦ {diagram.title}</span>
                          {diagram.persisted === false && (
                            <span style={{
                              fontSize: 10, fontWeight: 600, color: '#B45309',
                              background: '#FFFBEB', padding: '2px 8px', borderRadius: 6,
                            }}
                            >
                              {t.diagramNotPersisted}
                            </span>
                          )}
                        </div>
                        <div
                          style={{ maxWidth: '100%', overflow: 'auto', marginBottom: 12 }}
                          dangerouslySetInnerHTML={{ __html: diagram.svgData }}
                        />
                        {diagram.explanation && (
                          <div style={{
                            fontSize: 12, color: '#6B7280', fontStyle: 'italic',
                          }}
                          >
                            {diagram.explanation}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          ) : (
            <div style={{ padding: '32px 40px' }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', color: '#94A3B8', textTransform: 'uppercase', marginBottom: 8 }}>
                {t.masterMdSessionRag}
              </div>
              <h1 style={{ fontSize: 26, fontWeight: 800, color: '#0F172A', lineHeight: 1.25, margin: '0 0 8px' }}>
                {title}
              </h1>
              <p style={{ fontSize: 13, color: '#94A3B8', margin: '0 0 24px' }}>{meta}</p>
              <div style={{
                color: '#94A3B8', fontSize: '14px',
                textAlign: 'center', marginTop: '60px',
              }}
              >
                {t.noDocumentLoaded}
                <br />
                {t.uploadToStart}
              </div>
            </div>
          )
        ) : (
          <div style={{ textAlign: 'center', padding: 48, color: '#6B7280', fontSize: 14 }}>
            {tab === 'word' ? 'Microsoft Word' : 'Notion'} — {t.comingSoon}
          </div>
        )}
      </div>

      <DiagramModal
        isOpen={diagramModal.open}
        onClose={() => setDiagramModal((prev) => ({
          open: false,
          suggestion: null,
          sourceText: '',
          lastInserted: prev.lastInserted,
        }))}
        sessionId={sessionId}
        suggestionText={diagramModal.suggestion?.text || ''}
        sourceText={diagramModal.sourceText}
        generateDiagram={(text, suggestion) => generateDiagram(sessionId, text, suggestion, lang)}
        onInsert={async (block) => {
          setInsertError(null);
          try {
            const saved = await addDocumentBlock(sessionId, block.block_type, block.content);
            const hydrated = blockContentToDiagram({
              ...block.content,
              id: saved?.id,
              persisted: Boolean(saved?.id && saved.id !== 'local'),
            });
            setSavedDiagrams((prev) => [...prev, hydrated]);
            setDiagramModal((prev) => ({
              ...prev,
              open: false,
              lastInserted: block.content,
            }));
          } catch (e) {
            setInsertError(e?.message || t.diagramInsertFailed);
          }
        }}
      />
    </div>
  );
}
