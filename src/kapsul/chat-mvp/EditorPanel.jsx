import { useState } from 'react';
import { KapsulIcons as Icons } from '../icons.jsx';

export function EditorPanel({
  onClose, highlight = false, k, isV2, content = '', onContentChange, lang = 'fr', fill = false,
}) {
  const [tab, setTab] = useState('kapsul');
  const fr = lang === 'fr';
  const tabs = [
    { id: 'kapsul', label: fr ? 'Éditeur Kapsul' : 'Kapsul Editor', color: k.primary },
    { id: 'word', label: 'MS Word', color: '#1E40AF' },
    { id: 'notion', label: 'Notion', color: isV2 ? k.text : '#111827' },
  ];

  return (
    <div style={{
      width: fill ? '100%' : '50%', minWidth: 320, display: 'flex', flexDirection: 'column',
      background: k.surface, borderLeft: `1px solid ${k.border}`,
      outline: highlight ? `2px solid ${k.primary}` : 'none', transition: 'outline 400ms',
    }}>
      <div style={{
        height: 52, padding: '0 12px', display: 'flex', alignItems: 'center', gap: 3,
        borderBottom: `1px solid ${k.border}`, background: k.surfaceAlt, flexShrink: 0,
      }}>
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button key={t.id} type="button" onClick={() => setTab(t.id)} style={{
              display: 'inline-flex', alignItems: 'center', gap: 7,
              padding: '7px 13px', borderRadius: isV2 ? 4 : 8,
              background: active ? k.surface : 'transparent',
              border: active ? `1px solid ${k.border}` : '1px solid transparent',
              color: active ? t.color : k.textMuted,
              fontWeight: 600, fontSize: 12, fontFamily: 'inherit', cursor: 'pointer',
            }}>
              <Icons.File size={13} />
              {t.label}
              {active && <span style={{ width: 5, height: 5, borderRadius: '50%', background: k.success }} />}
            </button>
          );
        })}
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 11, color: k.success, fontWeight: 600 }}>
          {fr ? 'Auto-saved' : 'Auto-saved'}
        </span>
        {onClose && (
          <button type="button" onClick={onClose} title={fr ? 'Fermer' : 'Close'} style={{
            width: 32, height: 32, border: 'none', background: 'transparent',
            cursor: 'pointer', color: k.textMuted, fontSize: 18,
          }}>×</button>
        )}
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: '32px 40px', background: k.bg }}>
        {tab === 'kapsul' ? (
          <div style={{ maxWidth: 580, margin: '0 auto' }}>
            <div className="kp-eyebrow" style={{ marginBottom: 8 }}>{fr ? 'Mémoire · Brouillon' : 'Memo · Draft'}</div>
            <textarea
              value={content}
              onChange={(e) => onContentChange?.(e.target.value)}
              placeholder={fr ? 'Votre document…' : 'Your document…'}
              style={{
                width: '100%', minHeight: 400, border: 'none', outline: 'none',
                background: 'transparent', fontFamily: k.fontUI, fontSize: 14,
                lineHeight: 1.75, color: k.text, resize: 'vertical',
              }}
            />
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: 48, color: k.textMuted, fontSize: 14 }}>
            {tab === 'word' ? 'Microsoft Word' : 'Notion'} — {fr ? 'Bientôt disponible' : 'Coming soon'}
          </div>
        )}
      </div>
    </div>
  );
}
