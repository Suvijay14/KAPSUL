import { useState } from 'react';
import React from 'react';
import ReactMarkdown from 'react-markdown';
import { KapsulIcons as Icons } from '../icons.jsx';

function SuggestionCard({ text }) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <div style={{
      background: '#EFF6FF', border: '1px solid #BFDBFE',
      borderLeft: '3px solid #2563EB', borderRadius: '0 8px 8px 0',
      padding: '12px 14px', margin: '10px 0', display: 'flex', flexDirection: 'column', gap: 8,
    }}>
      <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.1em', color: '#2563EB' }}>
        SUGGESTION KAPSUL
      </div>
      <p style={{ fontSize: 13, color: '#1E40AF', margin: 0, lineHeight: 1.5 }}>{text}</p>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <button type="button" style={{ background: '#2563EB', color: '#fff', border: 'none', borderRadius: 6, padding: '5px 12px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
          + Ajouter
        </button>
        <button type="button" style={{ background: '#fff', color: '#2563EB', border: '1px solid #BFDBFE', borderRadius: 6, padding: '5px 12px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
          ✦ Transformer en schéma
        </button>
        <button type="button" onClick={() => setDismissed(true)} style={{ background: 'none', border: 'none', color: '#94A3B8', fontSize: 12, cursor: 'pointer' }}>
          Ignorer
        </button>
      </div>
    </div>
  );
}

const MD_COMPONENTS = {
  h1: ({ children }) => (
    <h1 style={{ fontSize: 22, fontWeight: 800, color: '#0F172A', margin: '0 0 6px', lineHeight: 1.25 }}>{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 style={{ fontSize: 16, fontWeight: 700, color: '#1E293B', margin: '24px 0 8px', paddingBottom: 6, borderBottom: '1px solid #E2E8F0' }}>{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 style={{ fontSize: 14, fontWeight: 600, color: '#2563EB', margin: '16px 0 6px' }}>{children}</h3>
  ),
  p: ({ children }) => (
    <p style={{ margin: '0 0 10px', color: '#334155', lineHeight: 1.7 }}>{children}</p>
  ),
  strong: ({ children }) => (
    <strong style={{ fontWeight: 600, color: '#0F172A' }}>{children}</strong>
  ),
  em: ({ children }) => (
    <em style={{ fontStyle: 'italic', color: '#475569' }}>{children}</em>
  ),
  ul: ({ children }) => (
    <ul style={{ paddingLeft: 20, margin: '6px 0 10px' }}>{children}</ul>
  ),
  ol: ({ children }) => (
    <ol style={{ paddingLeft: 20, margin: '6px 0 10px' }}>{children}</ol>
  ),
  li: ({ children }) => (
    <li style={{ marginBottom: 5, color: '#334155', lineHeight: 1.6 }}>{children}</li>
  ),
  blockquote: ({ children }) => (
    <blockquote style={{ background: '#F8FAFC', borderLeft: '3px solid #2563EB', padding: '10px 14px', borderRadius: '0 8px 8px 0', margin: '12px 0', color: '#475569' }}>
      {children}
    </blockquote>
  ),
  pre: ({ children }) => (
    <pre style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: 14, borderRadius: 8, overflowX: 'auto', fontSize: 12, margin: '10px 0' }}>
      {children}
    </pre>
  ),
  code: ({ children, className }) => /language-/.test(className || '')
    ? <code style={{ fontFamily: 'ui-monospace,monospace', color: '#334155' }}>{children}</code>
    : <code style={{ background: '#F1F5F9', padding: '1px 5px', borderRadius: 4, fontSize: 12, fontFamily: 'ui-monospace,monospace', color: '#2563EB' }}>{children}</code>,
  hr: () => (
    <hr style={{ border: 'none', borderTop: '1px solid #E2E8F0', margin: '20px 0' }} />
  ),
};

export function EditorPanel({
  onClose,
  highlight = false,
  lang = 'fr',
  fill = false,
  content = '',
  onContentChange,
  docTitle,
  docMeta,
}) {
  const fr = lang === 'fr';
  const [tab, setTab] = useState('kapsul');
  const [editMode, setEditMode] = useState(false);

  const tabs = [
    { id: 'kapsul', label: fr ? 'Éditeur Kapsul' : 'Kapsul Editor', color: '#2563EB' },
    { id: 'word',   label: 'MS Word',   color: '#1E40AF' },
    { id: 'notion', label: 'Notion',    color: '#111827' },
  ];

  const title = docTitle || (fr ? 'Document de session' : 'Session document');
  const meta  = docMeta  || (fr ? 'Contenu agrégé de vos cours sélectionnés' : 'Aggregated content from selected courses');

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
      <div style={{ flex: 1, overflow: 'auto', background: '#fff' }}>
        {tab === 'kapsul' ? (
          content ? (
            editMode ? (
              /* Raw edit mode */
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
              /* Formatted document view */
              <div>
                {/* Document header */}
                <div style={{ padding: '24px 32px 0' }}>
                  <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', color: '#94A3B8', textTransform: 'uppercase', marginBottom: 8 }}>
                    MÉMOIRE · BROUILLON
                  </div>
                  <h1 style={{ fontSize: 26, fontWeight: 800, color: '#0F172A', lineHeight: 1.25, margin: '0 0 8px' }}>
                    {title}
                  </h1>
                  <div style={{ fontSize: 13, color: '#94A3B8', marginBottom: 24 }}>
                    {meta}
                  </div>
                  <hr style={{ border: 'none', borderTop: '1px solid #E2E8F0', marginBottom: 24 }} />
                </div>

                {/* Markdown content */}
                <div style={{
                  padding: '0 32px 40px',
                  fontFamily: "'Inter', -apple-system, sans-serif",
                  fontSize: 14, lineHeight: 1.7, color: '#1E293B',
                }}>
                  <ReactMarkdown components={MD_COMPONENTS}>{content}</ReactMarkdown>
                </div>
              </div>
            )
          ) : (
            /* Empty state */
            <div style={{ padding: '32px 40px' }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', color: '#94A3B8', textTransform: 'uppercase', marginBottom: 8 }}>
                MÉMOIRE · BROUILLON
              </div>
              <h1 style={{ fontSize: 26, fontWeight: 800, color: '#0F172A', lineHeight: 1.25, margin: '0 0 8px' }}>
                {title}
              </h1>
              <p style={{ fontSize: 13, color: '#94A3B8', margin: '0 0 24px' }}>{meta}</p>
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                padding: 40, textAlign: 'center', color: '#94A3B8', fontSize: 14,
                border: '1px dashed #E2E8F0', borderRadius: 10, background: '#F8FAFC',
              }}>
                {fr
                  ? 'Sélectionnez des cours et démarrez une session pour charger le document.'
                  : 'Select courses and start a session to load the document.'}
              </div>
            </div>
          )
        ) : (
          <div style={{ textAlign: 'center', padding: 48, color: '#6B7280', fontSize: 14 }}>
            {tab === 'word' ? 'Microsoft Word' : 'Notion'} — {fr ? 'Bientôt disponible' : 'Coming soon'}
          </div>
        )}
      </div>
    </div>
  );
}
