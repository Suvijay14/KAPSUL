import { useState } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';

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

  const tabs = [
    { id: 'kapsul', label: fr ? 'Éditeur Kapsul' : 'Kapsul Editor', color: '#2563EB' },
    { id: 'word', label: 'MS Word', color: '#1E40AF' },
    { id: 'notion', label: 'Notion', color: '#111827' },
  ];

  const title = docTitle || (fr ? 'Document de session' : 'Session document');
  const meta = docMeta || (fr ? 'Contenu agrégé de vos cours sélectionnés' : 'Aggregated content from selected courses');

  return (
    <div style={{
      width: fill ? '100%' : '50%',
      minWidth: 320,
      display: 'flex',
      flexDirection: 'column',
      background: '#ffffff',
      borderLeft: '1px solid #E5E7EB',
      outline: highlight ? '2px solid #2563EB' : 'none',
      transition: 'outline 400ms',
    }}>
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
        <span style={{ fontSize: 11, color: '#22C55E', fontWeight: 600 }}>Auto-saved</span>
        {onClose && (
          <button type="button" onClick={onClose} title={fr ? 'Fermer' : 'Close'} style={{
            width: 32, height: 32, border: 'none', background: 'transparent',
            cursor: 'pointer', color: '#9CA3AF', fontSize: 18, fontFamily: 'inherit',
          }}>×</button>
        )}
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: '32px 40px', background: '#fff' }}>
        {tab === 'kapsul' ? (
          <div style={{ maxWidth: 580, margin: '0 auto', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <div style={{
              fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.10em',
              color: '#9CA3AF', marginBottom: 8,
            }}>
              {fr ? 'Master MD · Session RAG' : 'Master MD · RAG session'}
            </div>
            <h2 style={{
              margin: '0 0 6px', fontWeight: 700, fontSize: 20, letterSpacing: '-0.02em', color: '#111827',
            }}>
              {title}
            </h2>
            <p style={{ margin: '0 0 20px', fontSize: 13, color: '#9CA3AF' }}>{meta}</p>
            {content ? (
              <textarea
                value={content}
                onChange={(e) => onContentChange?.(e.target.value)}
                style={{
                  flex: 1, width: '100%', minHeight: 360, border: '1px solid #E5E7EB',
                  borderRadius: 10, padding: '16px 18px', outline: 'none',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: 13, lineHeight: 1.65, color: '#374151', resize: 'vertical',
                  background: '#FAFAFA',
                }}
              />
            ) : (
              <div style={{
                flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                padding: 32, textAlign: 'center', color: '#94A3B8', fontSize: 14,
                border: '1px dashed #E2E8F0', borderRadius: 10, background: '#F8FAFC',
              }}>
                {fr
                  ? 'Sélectionnez des cours et démarrez une session pour charger le document.'
                  : 'Select courses and start a session to load the document.'}
              </div>
            )}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: 48, color: '#6B7280', fontSize: 14 }}>
            {tab === 'word' ? 'Microsoft Word' : 'Notion'} — {fr ? 'Bientôt disponible' : 'Coming soon'}
          </div>
        )}
      </div>
    </div>
  );
}
