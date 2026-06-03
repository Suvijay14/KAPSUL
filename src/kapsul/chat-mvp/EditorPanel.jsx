import { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { fetchSuggestions, generateDiagram, addDocumentBlock } from './api.js';
import { DiagramModal } from './DiagramModal.jsx';
import { KapsulIcons as Icons } from '../icons.jsx';

function renderDocumentWithSuggestions(content, suggestions, dismissed, onDismiss, onAdd, onTransform) {
  if (!content) return null;

  const parts = content.split(/(?=\n#{1,3} )/);
  const activeSuggestions = suggestions.filter((s) => !dismissed.has(s.id));

  return parts.map((part, idx) => {
    const suggestion = activeSuggestions.find((s) => s.section_index === idx);

    return (
      <div key={idx}>
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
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
          <div style={{
            background: '#EFF6FF',
            border: '1px solid #BFDBFE',
            borderLeft: '3px solid #2563EB',
            borderRadius: '0 10px 10px 0',
            padding: '12px 16px',
            margin: '12px 0 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: '6px',
            }}>
              <div style={{
                width: '20px', height: '20px', borderRadius: '6px',
                background: '#2563EB', display: 'flex',
                alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
                <span style={{ color: 'white', fontSize: '11px' }}>✦</span>
              </div>
              <span style={{
                fontSize: '10px', fontWeight: 800,
                letterSpacing: '0.1em', color: '#2563EB',
                textTransform: 'uppercase',
              }}
              >
                SUGGESTION KAPSUL
              </span>
            </div>

            <p style={{
              fontSize: '13px', color: '#1E40AF',
              margin: 0, lineHeight: '1.55',
            }}
            >
              {suggestion.text}
            </p>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => onAdd && onAdd(suggestion)}
                style={{
                  background: '#2563EB', color: 'white',
                  border: 'none', borderRadius: '7px',
                  padding: '5px 14px', fontSize: '12px',
                  fontWeight: 600, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: '4px',
                }}
              >
                + Ajouter
              </button>
              <button
                type="button"
                onClick={() => {
                  const sourceText = content?.slice(0, 2000) || '';
                  onTransform?.({ suggestion, sourceText });
                }}
                style={{
                  background: 'white', color: '#2563EB',
                  border: '1px solid #BFDBFE', borderRadius: '7px',
                  padding: '5px 14px', fontSize: '12px',
                  fontWeight: 600, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: '4px',
                }}
              >
                ✦ Transformer en schéma
              </button>
              <button
                type="button"
                onClick={() => onDismiss(suggestion.id)}
                style={{
                  background: 'none', border: 'none',
                  color: '#94A3B8', fontSize: '12px',
                  cursor: 'pointer', padding: '5px',
                }}
              >
                Ignorer
              </button>
            </div>
          </div>
        )}
      </div>
    );
  });
}

export function EditorPanel({
  onClose,
  highlight = false,
  lang = 'fr',
  fill = false,
  content = '',
  onContentChange,
  docTitle,
  docMeta,
  sessionId = null,
  fileNames,
}) {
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

  useEffect(() => {
    setSuggestionsLoaded(false);
    setSuggestions([]);
    setDismissed(new Set());
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId || suggestionsLoaded) return;
    if (!content || content.length < 100) return;

    setLoadingSuggestions(true);
    fetchSuggestions(sessionId)
      .then((data) => {
        setSuggestions(data.suggestions || []);
        setSuggestionsLoaded(true);
      })
      .catch(() => setSuggestions([]))
      .finally(() => setLoadingSuggestions(false));
  }, [sessionId, content, suggestionsLoaded]);

  const tabs = [
    { id: 'kapsul', label: fr ? 'Éditeur Kapsul' : 'Kapsul Editor', color: '#2563EB' },
    { id: 'word',   label: 'MS Word',   color: '#1E40AF' },
    { id: 'notion', label: 'Notion',    color: '#111827' },
  ];

  const title = docTitle || (fr ? 'Document de session' : 'Session document');
  const meta  = docMeta  || (fr ? 'Contenu agrégé de vos cours sélectionnés' : 'Aggregated content from selected courses');
  const filesLabel = fileNames || meta;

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
            {editMode ? (fr ? '← Aperçu' : '← Preview') : (fr ? '✎ Modifier' : '✎ Edit')}
          </button>
        )}
        <span style={{ fontSize: 11, color: '#22C55E', fontWeight: 600, marginLeft: 6 }}>Auto-saved</span>
        {onClose && (
          <button type="button" onClick={onClose} title={fr ? 'Fermer' : 'Close'} style={{
            width: 32, height: 32, border: 'none', background: 'transparent',
            cursor: 'pointer', color: '#9CA3AF', fontSize: 18, fontFamily: 'inherit',
          }}>×</button>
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
                    MASTER MD · SESSION RAG
                  </div>
                  {title && (
                    <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#0F172A', lineHeight: 1.25, margin: '0 0 6px' }}>
                      {title}
                    </h1>
                  )}
                  <div style={{ fontSize: '12px', color: '#94A3B8', marginTop: '4px' }}>
                    {filesLabel || (fr ? 'Documents analysés' : 'Analyzed documents')}
                  </div>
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
                    {fr ? 'Kapsul analyse le document...' : 'Kapsul is analyzing the document...'}
                  </div>
                )}

                {renderDocumentWithSuggestions(
                  content,
                  suggestions,
                  dismissed,
                  (id) => setDismissed((prev) => new Set([...prev, id])),
                  (suggestion) => console.log('Add suggestion:', suggestion),
                  ({ suggestion, sourceText }) => {
                    setDiagramModal({
                      open: true,
                      suggestion,
                      sourceText,
                      lastInserted: null,
                    });
                  },
                )}

                {diagramModal.lastInserted && (
                  <div style={{ marginTop: 32, padding: '0 16px' }}>
                    <div style={{
                      fontSize: 11, fontWeight: 700, color: '#94A3B8',
                      letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 16,
                    }}
                    >
                      SCHÉMAS GÉNÉRÉS
                    </div>
                    <div style={{
                      border: '1px solid #E5E7EB', borderRadius: 14, padding: 16,
                      background: '#fff', marginBottom: 16,
                    }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#374151', marginBottom: 12 }}>
                        ✦ {diagramModal.lastInserted.title}
                      </div>
                      <div
                        style={{ maxWidth: '100%', overflow: 'auto', marginBottom: 12 }}
                        dangerouslySetInnerHTML={{ __html: diagramModal.lastInserted.svgData }}
                      />
                      {diagramModal.lastInserted.explanation && (
                        <div style={{
                          fontSize: 12, color: '#6B7280', fontStyle: 'italic',
                        }}
                        >
                          {diagramModal.lastInserted.explanation}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          ) : (
            <div style={{ padding: '32px 40px' }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', color: '#94A3B8', textTransform: 'uppercase', marginBottom: 8 }}>
                MASTER MD · SESSION RAG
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
                {fr ? (
                  <>
                    Aucun document chargé.
                    <br />
                    Uploadez des fichiers pour commencer.
                  </>
                ) : (
                  <>
                    No document loaded.
                    <br />
                    Upload files to get started.
                  </>
                )}
              </div>
            </div>
          )
        ) : (
          <div style={{ textAlign: 'center', padding: 48, color: '#6B7280', fontSize: 14 }}>
            {tab === 'word' ? 'Microsoft Word' : 'Notion'} — {fr ? 'Bientôt disponible' : 'Coming soon'}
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
        generateDiagram={generateDiagram}
        onInsert={async (block) => {
          try {
            await addDocumentBlock(sessionId, block.block_type, block.content);
            setDiagramModal((prev) => ({
              ...prev,
              open: false,
              lastInserted: block.content,
            }));
          } catch (e) {
            console.error('[insert diagram]', e);
          }
        }}
      />
    </div>
  );
}
