import ReactMarkdown from 'react-markdown';
import { KapsulIcons as Ic } from '../icons.jsx';
import { KAPSUL_I18N, localizeMasterMarkdown } from '../i18n.js';
import {
  MARKDOWN_MATH_REMARK_PLUGINS,
  MARKDOWN_MATH_REHYPE_PLUGINS,
} from './markdownMath.js';

const MD_COMPONENTS = {
  h1: ({ children }) => (
    <h1 style={{ fontSize: 22, fontWeight: 800, color: '#0F172A', margin: '0 0 4px', lineHeight: 1.2 }}>{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 style={{ fontSize: 16, fontWeight: 700, color: '#1E293B', margin: '20px 0 8px', paddingBottom: 4, borderBottom: '1px solid #E2E8F0' }}>{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 style={{ fontSize: 13, fontWeight: 600, color: '#2563EB', margin: '14px 0 5px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{children}</h3>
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
    <ul style={{ paddingLeft: 20, margin: '8px 0 10px' }}>{children}</ul>
  ),
  ol: ({ children }) => (
    <ol style={{ paddingLeft: 20, margin: '8px 0 10px' }}>{children}</ol>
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
    <hr style={{ border: 'none', borderTop: '1px solid #E2E8F0', margin: '16px 0' }} />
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
};

export function MasterMDPreview({ k, isV2, masterMD, onClose, mobile, lang = 'fr' }) {
  const fr = lang === 'fr';
  const t = KAPSUL_I18N[lang] || KAPSUL_I18N.fr;
  const displayMD = localizeMasterMarkdown(masterMD, lang);

  const copy = () => {
    navigator.clipboard.writeText(masterMD).catch(() => {});
  };

  return (
    <div style={{
      width: mobile ? '100%' : 420,
      flexShrink: 0,
      display: 'flex', flexDirection: 'column',
      background: isV2 ? k.surface : '#F8FAFC',
      borderLeft: mobile ? 'none' : `1px solid ${k.border}`,
      minHeight: 0,
      ...(mobile ? { position: 'absolute', inset: 0, zIndex: 20 } : {}),
    }}>
      <div style={{
        padding: '14px 16px', borderBottom: `1px solid ${k.border}`,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0,
      }}>
        <span style={{ fontSize: 14, fontWeight: 600, color: k.text }}>
          {fr ? 'Référence Maître' : 'Master Reference'}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button type="button" onClick={copy} style={{
            background: 'none', border: 'none', color: k.textMuted, cursor: 'pointer',
            fontSize: 12, display: 'flex', alignItems: 'center', gap: 4,
          }}>
            <Ic.Copy size={14} /> {fr ? 'Copier' : 'Copy'}
          </button>
          {mobile && (
            <button type="button" onClick={onClose} style={{
              background: 'none', border: 'none', color: k.text, cursor: 'pointer', fontSize: 20,
            }}>×</button>
          )}
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto' }}>
        <div style={{
          background: '#FFFFFF',
          border: '1px solid #E5E7EB',
          boxShadow: '0 4px 14px rgba(15, 23, 42, 0.06)',
          borderRadius: 16,
          margin: 16,
        }}>
          {/* Document header */}
          <div style={{ padding: '16px 20px 12px', borderBottom: '1px solid #F1F5F9' }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', color: '#94A3B8', textTransform: 'uppercase', marginBottom: 4 }}>
              {t.masterMdSessionRag}
            </div>
          </div>

          {/* Formatted markdown body */}
          <div style={{ padding: '16px 20px', fontFamily: "'Inter', -apple-system, sans-serif", fontSize: 14, lineHeight: 1.7, color: '#1E293B' }}>
            {displayMD ? (
              <ReactMarkdown remarkPlugins={MARKDOWN_MATH_REMARK_PLUGINS} rehypePlugins={MARKDOWN_MATH_REHYPE_PLUGINS} components={MD_COMPONENTS}>{displayMD}</ReactMarkdown>
            ) : (
              <div style={{ textAlign: 'center', padding: '32px 0', color: '#94A3B8', fontSize: 13 }}>
                {fr ? 'Démarrez une session pour charger la référence.' : 'Start a session to load the reference.'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
